import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt } from '@/lib/api-helpers'
import { today as todayWib } from '@/lib/library/date'
import { normalizeCategory } from '@/lib/library/categories'

/** GET /api/library/books?q=&category= → books with availability */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const category = url.searchParams.get('category') ?? ''

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = [{ title: { contains: q } }, { author: { contains: q } }, { code: { contains: q } }, { isbn: { contains: q } }]
    }
    if (category) where.category = category

    const books = await db.book.findMany({ where, orderBy: { title: 'asc' }, include: { loans: true } })
    const today = todayWib()

    const data = books.map((b) => {
      const active = b.loans.filter((l) => l.status === 'dipinjam')
      const overdue = active.filter((l) => l.dueDate < today)
      const available = Math.max(0, b.copies - active.length)
      return {
        id: b.id,
        code: b.code,
        title: b.title,
        author: b.author,
        category: b.category,
        isbn: b.isbn,
        description: b.description,
        copies: b.copies,
        coverVersion: b.coverVersion,
        available,
        activeLoans: active.length,
        overdueCount: overdue.length,
        status: available > 0 ? 'Tersedia' : 'Sedang Dipinjam',
      }
    })
    return ok({ data, total: data.length })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const title = asString(b.title)
    const author = asString(b.author)
    if (!title || !author) return bad('Judul dan penulis wajib diisi')

    const count = await db.book.count()
    const book = await db.book.create({
      data: {
        code: asString(b.code) ?? `BK-${String(count + 1).padStart(3, '0')}`,
        title,
        author,
        category: normalizeCategory(b.category),
        isbn: asString(b.isbn) ?? null,
        description: asString(b.description)?.slice(0, 1000) ?? null,
        copies: Math.max(1, asInt(b.copies) ?? 1),
      },
    })
    return ok(book, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
