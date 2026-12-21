import { db } from '@/lib/db'
import { ok, bad, handleDbError, requireUser, parseId, asInt } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

/** POST /api/classes/[id]/students — { studentIds: number[] } → pindahkan ke rombel ini */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req)
    if (!user || user.role === 'guru') return bad('Akses ditolak. Hanya admin/operator yang dapat mengatur rombel.', 403)
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    if (!(await db.classroom.findUnique({ where: { id } }))) return bad('Rombel tidak ditemukan', 404)
    const b = await req.json()
    const ids: number[] = Array.isArray(b?.studentIds)
      ? b.studentIds.map((v: unknown) => asInt(v)).filter((v: number | null): v is number => !!v)
      : []
    if (!ids.length) return bad('Pilih minimal satu siswa')
    const r = await db.student.updateMany({ where: { id: { in: ids }, status: 'Aktif' }, data: { classId: id } })
    return ok({ moved: r.count })
  } catch (e) {
    return handleDbError(e)
  }
}
