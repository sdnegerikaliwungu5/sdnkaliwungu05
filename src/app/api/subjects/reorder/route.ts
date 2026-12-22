import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, classAccessError, requireUser } from '@/lib/api-helpers'
import { sortByIds } from '@/lib/class-subjects'

/**
 * POST /api/subjects/reorder — { ids: number[], classId? }
 * - dengan classId (menu Nilai): urutan khusus rombel itu saja.
 * - tanpa classId (Buku Induk): urutan sekolah; mapel di luar daftar tidak bergeser.
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const ids: number[] = Array.isArray(b?.ids) ? [...new Set<number>(b.ids.map(Number))] : []
    if (!ids.length || ids.some((n) => !Number.isInteger(n) || n <= 0)) return bad('Daftar mata pelajaran tidak valid')

    const classId = asInt(b.classId)
    if (classId) {
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
      if (!(await db.classroom.findUnique({ where: { id: classId } }))) return bad('Kelas tidak ditemukan', 404)
      await db.classroom.update({ where: { id: classId }, data: { subjectOrder: JSON.stringify(ids) } })
      return ok({ success: true })
    }

    if ((await requireUser(req))?.role === 'guru') return bad('Urutan di Buku Induk hanya dapat diubah operator', 403)
    const first = await db.subject.findUnique({ where: { id: ids[0] } })
    if (!first) return bad('Mata pelajaran tidak ditemukan', 404)
    const all = await db.subject.findMany({
      where: { academicYear: first.academicYear },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    })
    const moved = sortByIds(all.filter((s) => ids.includes(s.id)), ids)
    const next = all.map((s) => (ids.includes(s.id) ? moved.shift()! : s))
    await db.$transaction(next.map((s, order) => db.subject.update({ where: { id: s.id }, data: { order } })))
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
