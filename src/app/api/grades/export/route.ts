import { db } from '@/lib/db'
import { bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import { subjectsForClass } from '@/lib/class-subjects'
import { finalGrade, DEFAULT_WEIGHTS, type RaporWeights } from '@/lib/grade-math'
import { sheetName, sheetRows } from '@/lib/grade-sheet'
import * as XLSX from 'xlsx'
import ExcelJS from 'exceljs'
import { styleWorkbook } from '@/lib/excel-style'
import { tpInPeriod } from '@/lib/tp-period'

/**
 * GET /api/grades/export?classId=N&subjectId=N|all&semester=1&year=2025/2026[&template=1]
 * → unduh .xlsx: satu lembar per mapel. template=1 = format import (tanpa Nilai Akhir).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const classId = asInt(url.searchParams.get('classId'))
    const all = url.searchParams.get('subjectId') === 'all'
    const subjectId = asInt(url.searchParams.get('subjectId'))
    const semester = url.searchParams.get('semester') ?? '1'
    const academicYear = url.searchParams.get('year') ?? '2025/2026'
    const template = url.searchParams.get('template') === '1'

    if (!classId) return bad('classId wajib diisi')
    if (!all && !subjectId) return bad('subjectId wajib diisi')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)

    const classroom = await db.classroom.findUnique({ where: { id: classId } })
    if (!classroom) return bad('Kelas tidak ditemukan', 404)
    const subjects = all
      ? await subjectsForClass(classId, academicYear)
      : await db.subject.findMany({ where: { id: subjectId! } })
    if (!subjects.length) return bad('Mata pelajaran tidak ditemukan', 404)

    const students = await db.student.findMany({
      where: { classId, status: 'Aktif' },
      orderBy: { name: 'asc' },
      select: { id: true, nis: true, name: true },
    })
    const ids = students.map((s) => s.id)
    const subjectIds = subjects.map((s) => s.id)
    const [tps, subjectGrades, cfg] = await Promise.all([
      db.learningObjective.findMany({
        where: { classId, subjectId: { in: subjectIds }, ...tpInPeriod(academicYear, semester) },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        include: { scores: { where: { studentId: { in: ids } } } },
      }),
      db.subjectGrade.findMany({ where: { studentId: { in: ids }, subjectId: { in: subjectIds }, semester, academicYear } }),
      db.raporConfig.findUnique({ where: { id: 'rapor' } }),
    ])
    const weights: RaporWeights = {
      lm: cfg?.lmWeight ?? DEFAULT_WEIGHTS.lm,
      asts: cfg?.astsWeight ?? DEFAULT_WEIGHTS.asts,
      asas: cfg?.asasWeight ?? DEFAULT_WEIGHTS.asas,
    }

    const wb = XLSX.utils.book_new()
    const used = new Set<string>()
    for (const subject of subjects) {
      const own = tps.filter((t) => t.subjectId === subject.id)
      const scores = own.map((t) => new Map(t.scores.map((s) => [s.studentId, s.value])))
      const rows = sheetRows(
        {
          className: classroom.name,
          subjectName: subject.name,
          semester,
          academicYear,
          tpTitles: own.map((t) => t.title),
          students: students.map((s) => {
            const sg = subjectGrades.find((g) => g.studentId === s.id && g.subjectId === subject.id)
            const tp = scores.map((m) => m.get(s.id) ?? null)
            const sts = sg?.sts ?? null
            const sas = sg?.sas ?? null
            return { nis: s.nis, name: s.name, tp, sts, sas, final: finalGrade({ tpValues: tp, sts, sas }, weights) }
          }),
        },
        !template
      )
      const ws = XLSX.utils.aoa_to_sheet(rows)
      ws['!cols'] = [{ wch: 16 }, { wch: 28 }, ...own.map(() => ({ wch: 14 })), { wch: 9 }, { wch: 9 }, { wch: 12 }]
      ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }]
      XLSX.utils.book_append_sheet(wb, ws, sheetName(subject.name, used))
    }

    const buf = await styleWorkbook(wb, new ExcelJS.Workbook()).xlsx.writeBuffer()
    const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    const filename = `${template ? 'format-nilai' : 'nilai'}-${all ? 'semua-mapel' : slug(subjects[0].name)}-kelas-${slug(classroom.name)}-smt-${semester}.xlsx`

    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    return handleDbError(e)
  }
}
