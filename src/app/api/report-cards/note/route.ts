import { db } from '@/lib/db'
import { ok, bad, handleDbError, studentAccessError } from '@/lib/api-helpers'

/**
 * POST /api/report-cards/note — simpan catatan wali kelas / tanggapan orang tua
 * untuk satu siswa pada semester & tahun pelajaran tertentu (upsert RaporNote).
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const studentId = Number(b?.studentId)
    if (!Number.isInteger(studentId) || studentId <= 0) return bad('studentId wajib diisi')

    const student = await db.student.findUnique({ where: { id: studentId } })
    if (student) {
      const sErr = await studentAccessError(req, [student.id])
      if (sErr) return bad(sErr, 403)
    }
    if (!student) return bad('Siswa tidak ditemukan', 404)

    const semester = typeof b?.semester === 'string' && b.semester === '2' ? '2' : '1'
    const academicYear =
      typeof b?.academicYear === 'string' && /^\d{4}\/\d{4}$/.test(b.academicYear)
        ? b.academicYear
        : '2025/2026'

    // hanya kolom yang dikirim yang diubah, agar yang lain tidak terhapus
    const waliNote = typeof b?.waliNote === 'string' ? b.waliNote.trim().slice(0, 2000) : undefined
    const parentNote = typeof b?.parentNote === 'string' ? b.parentNote.trim().slice(0, 2000) : undefined

    const note = await db.raporNote.upsert({
      where: { studentId_semester_academicYear: { studentId, semester, academicYear } },
      update: { waliNote, parentNote },
      create: { studentId, semester, academicYear, waliNote, parentNote },
    })
    return ok({ studentId, semester, academicYear, waliNote: note.waliNote, parentNote: note.parentNote })
  } catch (e) {
    return handleDbError(e)
  }
}
