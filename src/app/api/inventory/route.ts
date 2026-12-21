import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt } from '@/lib/api-helpers'

/** GET /api/inventory?q=&category=&condition= */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const category = url.searchParams.get('category') ?? ''
    const condition = url.searchParams.get('condition') ?? ''

    const where: Record<string, unknown> = {}
    if (q) where.OR = [{ name: { contains: q } }, { room: { contains: q } }]
    if (category) where.category = category
    if (condition) where.condition = condition

    const items = await db.inventoryItem.findMany({ where, orderBy: { name: 'asc' } })
    const summary = {
      totalItems: items.reduce((a, i) => a + i.quantity, 0),
      good: items.filter((i) => i.condition === 'Baik').length,
      lightDamage: items.filter((i) => i.condition === 'Rusak Ringan').length,
      heavyDamage: items.filter((i) => i.condition === 'Rusak Berat').length,
    }
    return ok({ data: items, total: items.length, summary })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const name = asString(b.name)
    if (!name) return bad('Nama barang wajib diisi')

    const item = await db.inventoryItem.create({
      data: {
        name,
        category: asString(b.category) ?? 'Lainnya',
        condition: asString(b.condition) ?? 'Baik',
        quantity: Math.max(1, asInt(b.quantity) ?? 1),
        room: asString(b.room) ?? '-',
      },
    })
    return ok(item, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
