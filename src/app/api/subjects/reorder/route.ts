import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, classAccessError, requireUser } from '@/lib/api-helpers'
import { subjectsForClass } from '@/lib/class-subjects'
import { setSchoolNumber } from '@/lib/school-order'
import { assignNumber, stringifyClassOrder } from '@/lib/subject-order'

/**
 * POST /api/subjects/reorder — { id, number, classId? }
 * - dengan classId (menu Nilai): urutan khusus rombel itu saja.
 * - tanpa classId (Buku Induk): urutan sekolah.
 * Pemilik lama nomor tersebut pindah ke urutan terakhir.
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const id = asInt(b.id)
    const number = asInt(b.number)
    if (!id || !number || number < 1 || number > 999) return bad('Nomor urut harus 1–999')
    const subject = await db.subject.findUnique({ where: { id } })
    if (!subject) return bad('Mata pelajaran tidak ditemukan', 404)

    const classId = asInt(b.classId)
    if (classId) {
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
      const list = await subjectsForClass(classId, subject.academicYear)
      if (!list.some((s) => s.id === id)) return bad('Mata pelajaran tidak dipakai di kelas ini', 404)
      const numbers = assignNumber(new Map(list.map((s) => [s.id, s.no])), id, number)
      await db.classroom.update({ where: { id: classId }, data: { subjectOrder: stringifyClassOrder(numbers) } })
      return ok({ success: true })
    }

    if ((await requireUser(req))?.role === 'guru') return bad('Urutan di Buku Induk hanya dapat diubah operator', 403)
    await setSchoolNumber(subject.academicYear, id, number)
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
