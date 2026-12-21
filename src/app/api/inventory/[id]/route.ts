import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asInt } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.name !== undefined) data.name = asString(b.name) ?? ''
    if (b.category !== undefined) data.category = asString(b.category) ?? 'Lainnya'
    if (b.condition !== undefined) data.condition = asString(b.condition) ?? 'Baik'
    if (b.quantity !== undefined) data.quantity = Math.max(1, asInt(b.quantity) ?? 1)
    if (b.room !== undefined) data.room = asString(b.room) ?? '-'

    const item = await db.inventoryItem.update({ where: { id }, data })
    return ok(item)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.inventoryItem.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
