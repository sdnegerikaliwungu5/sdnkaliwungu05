import { db } from '@/lib/db'
import { ok, bad, handleDbError, requireUser, parseId, asString, asInt } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

const DENIED = 'Akses ditolak. Hanya admin/operator yang dapat mengatur rombel.'

/** PATCH /api/classes/[id] — { name, level, homeroomTeacherId } */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req)
    if (!user || user.role === 'guru') return bad(DENIED, 403)
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()
    const name = asString(b.name)
    const level = asInt(b.level)
    if (!name || name.length > 20) return bad('Nama rombel wajib diisi (maks. 20 karakter)')
    if (!level || level < 1 || level > 6) return bad('Tingkat harus 1 sampai 6')
    const all = await db.classroom.findMany({ select: { id: true, name: true } })
    if (!all.some((c) => c.id === id)) return bad('Rombel tidak ditemukan', 404)
    if (all.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) return bad(`Rombel ${name} sudah ada`, 409)
    const room = await db.classroom.update({
      where: { id },
      data: { name, level, homeroomTeacherId: asInt(b.homeroomTeacherId) },
    })
    return ok(room)
  } catch (e) {
    return handleDbError(e)
  }
}

/** DELETE /api/classes/[id] — hanya bila tidak ada siswa aktif */
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req)
    if (!user || user.role === 'guru') return bad(DENIED, 403)
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    if (!(await db.classroom.findUnique({ where: { id } }))) return bad('Rombel tidak ditemukan', 404)
    const active = await db.student.count({ where: { classId: id, status: 'Aktif' } })
    if (active) return bad(`Masih ada ${active} siswa aktif. Pindahkan dulu ke rombel lain.`, 409)
    await db.$transaction([
      db.student.updateMany({ where: { classId: id }, data: { classId: null } }),
      db.classroom.delete({ where: { id } }),
    ])
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
