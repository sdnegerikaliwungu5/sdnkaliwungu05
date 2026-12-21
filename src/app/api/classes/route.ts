import { db } from '@/lib/db'
import { ok, bad, handleDbError, requireUser, allowedClassIdsForUser, asString, asInt } from '@/lib/api-helpers'

/**
 * GET /api/classes — daftar kelas + jumlah siswa (untuk pilihan & filter).
 * Guru dengan pembatasan kelas (diberi operator/kepsek) hanya melihat
 * kelas yang diampu — supaya fokus ke kelasnya sendiri.
 */
export async function GET(req: Request) {
  try {
    // pembatasan kelas hanya untuk role guru
    const user = await requireUser(req)
    const allowed = allowedClassIdsForUser(user)

    const classes = await db.classroom.findMany({
      where: allowed === null ? undefined : { id: { in: allowed } },
      orderBy: [{ level: 'desc' }, { name: 'asc' }],
      include: {
        homeroomTeacher: { select: { id: true, name: true } },
        _count: { select: { students: { where: { status: 'Aktif' } } } },
      },
    })
    return ok(
      classes.map((c) => ({
        id: c.id,
        name: c.name,
        level: c.level,
        homeroomTeacher: c.homeroomTeacher,
        studentCount: c._count.students,
      }))
    )
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/classes — { name, level, homeroomTeacherId? } → rombel baru */
export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    if (!user || user.role === 'guru') return bad('Akses ditolak. Hanya admin/operator yang dapat mengatur rombel.', 403)
    const b = await req.json()
    const name = asString(b.name)
    const level = asInt(b.level)
    if (!name || name.length > 20) return bad('Nama rombel wajib diisi (maks. 20 karakter)')
    if (!level || level < 1 || level > 6) return bad('Tingkat harus 1 sampai 6')
    const all = await db.classroom.findMany({ select: { name: true } })
    if (all.some((c) => c.name.toLowerCase() === name.toLowerCase())) return bad(`Rombel ${name} sudah ada`, 409)
    const room = await db.classroom.create({ data: { name, level, homeroomTeacherId: asInt(b.homeroomTeacherId) } })
    return ok(room, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
