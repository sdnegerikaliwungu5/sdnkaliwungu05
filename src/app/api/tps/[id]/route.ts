import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asInt, classAccessError } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

/**
 * PATCH /api/tps/[id] — { title?, order? } → ubah deskripsi / urutan TP
 */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const owner = await db.learningObjective.findUnique({ where: { id }, select: { classId: true } })
    const err = await classAccessError(req, owner?.classId ?? 0)
    if (err) return bad(err, 403)
    const b = await req.json()

    const data: Record<string, unknown> = {}
    const title = asString(b.title)
    if (title !== undefined) {
      if (!title) return bad('Deskripsi TP wajib diisi')
      if (title.length > 200) return bad('Deskripsi TP terlalu panjang (maks. 200 karakter)')
      data.title = title
    }
    const order = asInt(b.order)
    if (order !== null && order >= 0) data.order = order
    if (!Object.keys(data).length) return bad('Tidak ada perubahan')

    const tp = await db.learningObjective.update({ where: { id }, data })
    return ok(tp)
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * DELETE /api/tps/[id] → hapus TP beserta seluruh nilai sumatifnya (cascade).
 */
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')

    const tp = await db.learningObjective.findUnique({ where: { id }, include: { _count: { select: { scores: true } } } })
    if (!tp) return bad('TP tidak ditemukan', 404)

    const err = await classAccessError(req, tp.classId ?? 0)
    if (err) return bad(err, 403)

    await db.learningObjective.delete({ where: { id } })
    return ok({ success: true, deleted: { nilai: tp._count.scores } })
  } catch (e) {
    return handleDbError(e)
  }
}
