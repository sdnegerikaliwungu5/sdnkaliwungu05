import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString } from '@/lib/api-helpers'

/** GET /api/announcements?q=&priority= */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const priority = url.searchParams.get('priority') ?? ''

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = [{ title: { contains: q } }, { content: { contains: q } }, { author: { contains: q } }]
    }
    if (priority) where.priority = priority

    const announcements = await db.announcement.findMany({
      where,
      orderBy: [{ pinned: 'desc' }, { date: 'desc' }],
    })
    return ok({ data: announcements, total: announcements.length })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const title = asString(b.title)
    const content = asString(b.content)
    const author = asString(b.author)
    if (!title || !content || !author) return bad('Judul, isi, dan penulis wajib diisi')

    const announcement = await db.announcement.create({
      data: {
        title,
        content,
        author,
        priority: asString(b.priority) ?? 'normal',
        pinned: b.pinned === true,
        date: b.date ? new Date(b.date) : new Date(),
      },
    })
    return ok(announcement, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
