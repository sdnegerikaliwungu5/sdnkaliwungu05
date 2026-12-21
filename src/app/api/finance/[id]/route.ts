import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asInt, asDateOrNull } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.type !== undefined) {
      const v = asString(b.type)
      if (!v || !['income', 'expense'].includes(v)) return bad('Jenis transaksi tidak valid')
      data.type = v
    }
    if (b.description !== undefined) data.description = asString(b.description) ?? ''
    if (b.category !== undefined) data.category = asString(b.category) ?? 'Lainnya'
    if (b.amount !== undefined) {
      const v = asInt(b.amount)
      if (!v || v <= 0) return bad('Jumlah harus lebih dari 0')
      data.amount = v
    }
    if (b.date !== undefined) data.date = asDateOrNull(b.date) ?? undefined

    const transaction = await db.financeTransaction.update({ where: { id }, data })
    return ok(transaction)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.financeTransaction.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
