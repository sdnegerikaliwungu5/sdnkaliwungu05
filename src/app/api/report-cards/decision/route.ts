import { db } from '@/lib/db'
import { ok, bad, handleDbError, classAccessError } from '@/lib/api-helpers'

const PROMOTE = new Set(['naik', 'tinggal'])
const GRADUATE = new Set(['lulus', 'tidak-lulus'])

/**
 * POST /api/report-cards/decision — keputusan naik kelas / tinggal (kelas 1–5)
 * atau lulus / tidak lulus (kelas 6) untuk rapor akhir semester genap.
 * Body: { classId, academicYear, date, students: [{ studentId, result }] }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const classId = Number(b?.classId)
    if (!Number.isInteger(classId) || classId <= 0) return bad('classId wajib diisi')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)

    const classroom = await db.classroom.findUnique({ where: { id: classId } })
    if (!classroom) return bad('Kelas tidak ditemukan', 404)
    if (classroom.level < 1 || classroom.level > 6) return bad('Tingkat kelas tidak valid')

    const academicYear =
      typeof b?.academicYear === 'string' && /^\d{4}\/\d{4}$/.test(b.academicYear)
        ? b.academicYear
        : null
    const date =
      typeof b?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : null
    if (!date) return bad('Tanggal keputusan wajib diisi (YYYY-MM-DD)')

    const rows = Array.isArray(b?.students) ? b.students : []
    if (!rows.length) return bad('Daftar keputusan siswa kosong')

    // validasi hasil tiap siswa sesuai tingkat kelasnya
    const students = await db.student.findMany({
      where: { id: { in: rows.map((r: { studentId: number }) => Number(r.studentId)) } },
      include: { classroom: { select: { level: true } } },
    })
    const byId = new Map(students.map((s) => [s.id, s]))

    const valid: { studentId: number; result: string; classLevel: number }[] = []
    for (const r of rows) {
      const studentId = Number(r?.studentId)
      const result = String(r?.result ?? '')
      const s = byId.get(studentId)
      if (!s || !s.classroom) return bad(`Siswa dengan id ${studentId} tidak ditemukan di kelas ini`)
      const level = s.classroom.level
      if (level >= 6 && !GRADUATE.has(result)) {
        return bad(`Siswa ${s.name} (kelas 6) hanya boleh berstatus "lulus" atau "tidak-lulus"`)
      }
      if (level < 6 && !PROMOTE.has(result)) {
        return bad(`Siswa ${s.name} (kelas 1–5) hanya boleh berstatus "naik" atau "tinggal"`)
      }
      valid.push({ studentId, result, classLevel: level })
    }

    for (const v of valid) {
      await db.classProgress.upsert({
        where: { studentId_classLevel: { studentId: v.studentId, classLevel: v.classLevel } },
        update: { result: v.result, decisionDate: date, academicYear },
        create: {
          studentId: v.studentId,
          classLevel: v.classLevel,
          result: v.result,
          decisionDate: date,
          academicYear,
        },
      })
    }

    return ok({ updated: valid.length, date, academicYear })
  } catch (e) {
    return handleDbError(e)
  }
}
