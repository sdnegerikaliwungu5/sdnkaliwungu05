import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import { clampScore } from '@/lib/grade-math'
import * as XLSX from 'xlsx'
import { tpInPeriod } from '@/lib/tp-period'

/**
 * POST /api/grades/import (multipart/form-data)
 * fields: classId, subjectId, semester, year, file (.xlsx — hasil export = template)
 * → cocokkan siswa lewat NIS, upsert nilai TP / STS / SAS.
 */
export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const classId = asInt(form.get('classId'))
    const subjectId = asInt(form.get('subjectId'))
    const semester = String(form.get('semester') ?? '1')
    const academicYear = String(form.get('year') ?? '2025/2026')
    const file = form.get('file')

    if (!classId) return bad('classId wajib diisi')
    if (!subjectId) return bad('subjectId wajib diisi')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)
    if (!(file instanceof File)) return bad('File Excel wajib dilampirkan')
    if (file.size > 5 * 1024 * 1024) return bad('Ukuran file maksimal 5 MB')

    const subject = await db.subject.findUnique({
      where: { id: subjectId },
      include: { objectives: { where: { classId, ...tpInPeriod(academicYear, semester) }, orderBy: [{ order: 'asc' }, { id: 'asc' }] } },
    })
    if (!subject) return bad('Mata pelajaran tidak ditemukan', 404)

    const students = await db.student.findMany({
      where: { classId, status: 'Aktif' },
      select: { id: true, nis: true, name: true },
    })
    const byNis = new Map(students.map((s) => [s.nis.trim(), s]))

    /* ---- parse excel ---- */
    let wb: XLSX.WorkBook
    try {
      const buf = Buffer.from(await file.arrayBuffer())
      wb = XLSX.read(buf, { type: 'buffer' })
    } catch {
      return bad('File tidak dapat dibaca. Pastikan format .xlsx')
    }

    const sheetName = wb.SheetNames.find((n) => n.toLowerCase() === 'nilai') ?? wb.SheetNames[0]
    const sheet = wb.Sheets[sheetName]
    if (!sheet) return bad('Sheet "Nilai" tidak ditemukan di dalam file')

    const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: null })
    if (!grid.length) return bad('Sheet "Nilai" kosong')

    // cari baris header: harus memuat kolom NIS & Nama Siswa
    const headerRowIdx = grid.findIndex(
      (row) => Array.isArray(row) && String(row[0] ?? '').trim() === 'NIS' && /nama/i.test(String(row[1] ?? ''))
    )
    if (headerRowIdx === -1) return bad('Format file tidak dikenali — unduh template dari tombol Ekspor dulu, ya')
    const header = grid[headerRowIdx].map((c) => String(c ?? '').trim())

    // peta kolom: index → { kind: 'tp'|'sts'|'sas', tpId? }
    // ASTS/ASAS = istilah baru (Asesmen Sumatif Tengah/Akhir Semester);
    // STS/SAS (versi lama) tetap diterima agar file lama masih bisa diimpor.
    const colMap: { index: number; kind: 'tp' | 'sts' | 'sas'; tpId?: number }[] = []
    header.forEach((h, idx) => {
      if (idx < 2) return // NIS, Nama
      if (h === 'ASTS' || h === 'STS') colMap.push({ index: idx, kind: 'sts' })
      else if (h === 'ASAS' || h === 'SAS') colMap.push({ index: idx, kind: 'sas' })
      else {
        const m = h.match(/^TP\s*(\d+)/i)
        if (m) {
          const n = Number(m[1])
          const tp = subject.objectives[n - 1]
          if (tp) colMap.push({ index: idx, kind: 'tp', tpId: tp.id })
        }
      }
    })
    if (!colMap.length) return bad('Tidak ada kolom nilai (TP / ASTS / ASAS) yang dikenali di file')

    /* ---- proses baris ---- */
    const unmatched: string[] = []
    const ops: Prisma.PrismaPromise<unknown>[] = []
    let matchedRows = 0
    let cells = 0

    for (let i = headerRowIdx + 1; i < grid.length; i++) {
      const row = grid[i]
      if (!Array.isArray(row)) continue
      const nis = String(row[0] ?? '').trim()
      const nama = String(row[1] ?? '').trim()
      if (!nis && !nama) continue

      const student = byNis.get(nis)
      if (!student) {
        if (nis || nama) unmatched.push(nis ? `${nis} — ${nama}` : nama)
        continue
      }

      const tpData: Record<string, number | null> = {}
      let sts: number | null | undefined
      let sas: number | null | undefined

      for (const col of colMap) {
        const raw = row[col.index]
        const value = parseScore(raw)
        if (value === undefined) continue // sel terisi teks aneh → skip
        if (col.kind === 'tp' && col.tpId !== undefined) {
          tpData[String(col.tpId)] = value === null ? null : clampScore(value)
          if (value !== null) cells++
        } else if (col.kind === 'sts') {
          sts = value === null ? null : clampScore(value)
          if (value !== null) cells++
        } else if (col.kind === 'sas') {
          sas = value === null ? null : clampScore(value)
          if (value !== null) cells++
        }
      }

      for (const [tpId, value] of Object.entries(tpData)) {
        // sel kosong hanya menghapus nilai lama — tidak membuat baris baru
        if (value === null) {
          ops.push(
            db.tpScore.updateMany({ where: { studentId: student.id, tpId: Number(tpId) }, data: { value: null } })
          )
        } else {
          ops.push(
            db.tpScore.upsert({
              where: { studentId_tpId: { studentId: student.id, tpId: Number(tpId) } },
              update: { value },
              create: { studentId: student.id, tpId: Number(tpId), value },
            })
          )
        }
      }
      if (sts !== undefined || sas !== undefined) {
        const data: Record<string, number | null> = {}
        if (sts !== undefined) data.sts = sts
        if (sas !== undefined) data.sas = sas
        ops.push(
          db.subjectGrade.upsert({
            where: { studentId_subjectId_semester_academicYear: { studentId: student.id, subjectId, semester, academicYear } },
            update: data,
            create: { studentId: student.id, subjectId, semester, academicYear, ...data },
          })
        )
      }
      matchedRows++
    }

    if (!matchedRows) {
      return bad('Tidak ada baris siswa yang cocok dengan NIS di kelas ini. Pastikan NIS tidak berubah.')
    }
    if (!ops.length) {
      return bad('Tidak ada nilai yang berubah di dalam file')
    }

    await db.$transaction(ops)

    return ok({
      success: true,
      matched: matchedRows,
      cells,
      unmatched: unmatched.slice(0, 20),
      unmatchedCount: unmatched.length,
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/** sel excel → number | null (kosong) | undefined (tidak valid / teks) */
function parseScore(raw: unknown): number | null | undefined {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null
  const n = Number(String(raw).replace(',', '.'))
  if (!Number.isFinite(n)) return undefined
  return n
}
