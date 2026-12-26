import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, classAccessError } from '@/lib/api-helpers'
import { subjectsForClass } from '@/lib/class-subjects'
import { clampScore } from '@/lib/grade-math'
import { matchTp, parseScore, parseSheet, type ParsedSheet } from '@/lib/grade-sheet'
import * as XLSX from 'xlsx'
import { tpInPeriod } from '@/lib/tp-period'

/**
 * POST /api/grades/import (multipart/form-data: file)
 * Kelas & mapel dibaca dari identitas di tiap lembar. Bila satu lembar bermasalah,
 * tidak ada yang disimpan.
 */
export async function POST(req: Request) {
  try {
    const file = (await req.formData()).get('file')
    if (!(file instanceof File)) return bad('File Excel wajib dilampirkan')
    if (file.size > 5 * 1024 * 1024) return bad('Ukuran file maksimal 5 MB')

    let wb: XLSX.WorkBook
    try {
      wb = XLSX.read(Buffer.from(await file.arrayBuffer()), { type: 'buffer' })
    } catch {
      return bad('File tidak dapat dibaca. Pastikan format .xlsx')
    }
    const sheets = wb.SheetNames.flatMap(
      (n) => parseSheet(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, blankrows: false, defval: null })) ?? []
    )
    if (!sheets.length) return bad('Format file tidak dikenali. Unduh dulu "Format import" dari menu Excel, lalu isi nilainya di situ.')

    const school = await db.school.findFirst()
    const semester = school?.semester ?? '1'
    const academicYear = school?.academicYear ?? '2025/2026'
    const rooms = await db.classroom.findMany()
    const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

    const ops: Prisma.PrismaPromise<unknown>[] = []
    const results: { label: string; students: number; cells: number }[] = []
    const unmatched: string[] = []

    for (const sheet of sheets) {
      const done = await readSheet(sheet)
      if (typeof done === 'string') return bad(`${sheet.subjectName} kelas ${sheet.className}: ${done}`)
      if (done.cells) results.push(done)
    }

    if (!ops.length) return bad('Tidak ada nilai terisi yang bisa diimpor. Cek isian dan NIS siswa.')
    await db.$transaction(ops)
    return ok({ success: true, results, unmatched: unmatched.slice(0, 10), unmatchedCount: unmatched.length })

    /** kembalikan pesan kesalahan, atau ringkasan lembar */
    async function readSheet(sheet: ParsedSheet) {
      if (sheet.semester !== semester || sheet.academicYear !== academicYear) {
        return `file ini untuk semester ${sheet.semester} TA ${sheet.academicYear}, sekarang semester ${semester} TA ${academicYear}. Unduh format yang baru.`
      }
      const room = rooms.find((r) => same(r.name, sheet.className))
      if (!room) return 'kelas tidak ditemukan'
      const err = await classAccessError(req, room.id)
      if (err) return err
      const subject = (await subjectsForClass(room.id, academicYear)).find((s) => same(s.name, sheet.subjectName))
      if (!subject) return 'mata pelajaran ini tidak ada di kelas tersebut'

      const [tps, students] = await Promise.all([
        db.learningObjective.findMany({
          where: { classId: room.id, subjectId: subject.id, ...tpInPeriod(academicYear, semester) },
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
        }),
        db.student.findMany({ where: { classId: room.id, status: 'Aktif' }, select: { id: true, nis: true } }),
      ])
      const byNis = new Map(students.map((s) => [s.nis.trim(), s.id]))
      let filled = 0
      let cells = 0

      for (const row of sheet.rows) {
        const studentId = byNis.get(row.nis)
        const values = sheet.columns.flatMap((column) => {
          const value = parseScore(row.cells[column.index])
          return value === null ? [] : [{ column, value: clampScore(value) }]
        })
        if (!values.length) continue
        if (!studentId) {
          unmatched.push(`${row.nis} ${row.name}`.trim())
          continue
        }
        const sumatif: { sts?: number | null; sas?: number | null } = {}
        for (const { column, value } of values) {
          if (column.kind !== 'tp') {
            sumatif[column.kind] = value
            continue
          }
          const tp = matchTp(tps, column)
          if (!tp) return `kolom TP ${column.number} tidak cocok dengan TP sekarang. Unduh format yang baru.`
          ops.push(
            db.tpScore.upsert({
              where: { studentId_tpId: { studentId, tpId: tp.id } },
              update: { value },
              create: { studentId, tpId: tp.id, value },
            })
          )
        }
        if (Object.keys(sumatif).length) {
          ops.push(
            db.subjectGrade.upsert({
              where: { studentId_subjectId_semester_academicYear: { studentId, subjectId: subject.id, semester, academicYear } },
              update: sumatif,
              create: { studentId, subjectId: subject.id, semester, academicYear, ...sumatif },
            })
          )
        }
        filled++
        cells += values.length
      }
      return { label: `${subject.name} · Kelas ${room.name}`, students: filled, cells }
    }
  } catch (e) {
    return handleDbError(e)
  }
}
