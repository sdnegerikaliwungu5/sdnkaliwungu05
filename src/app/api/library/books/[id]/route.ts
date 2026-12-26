import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asInt } from '@/lib/api-helpers'
import { normalizeCategory } from '@/lib/library/categories'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.title !== undefined) data.title = asString(b.title) ?? ''
    if (b.author !== undefined) data.author = asString(b.author) ?? ''
    if (b.category !== undefined) data.category = normalizeCategory(b.category)
    if (b.isbn !== undefined) data.isbn = asString(b.isbn)
    if (b.description !== undefined) data.description = asString(b.description)?.slice(0, 1000) ?? null
    if (b.copies !== undefined) data.copies = Math.max(1, asInt(b.copies) ?? 1)

    const book = await db.book.update({ where: { id }, data })
    return ok(book)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const active = await db.bookLoan.count({ where: { bookId: id, status: 'dipinjam' } })
    if (active > 0) return bad('Buku sedang dipinjam, tidak dapat dihapus')
    // satu transaksi: bila buku tidak bisa dihapus (masih ada riwayat pinjam), sampulnya tetap ada
    await db.$transaction([db.bookCover.deleteMany({ where: { bookId: id } }), db.book.delete({ where: { id } })])
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
