import { db } from '@/lib/db'
import { ok, handleDbError, requireUser, allowedClassIdsForUser } from '@/lib/api-helpers'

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
