import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.title !== undefined) {
      const v = asString(b.title)
      if (!v) return bad('Judul wajib diisi')
      data.title = v
    }
    if (b.content !== undefined) {
      const v = asString(b.content)
      if (!v) return bad('Isi wajib diisi')
      data.content = v
    }
    if (b.author !== undefined) data.author = asString(b.author)
    if (b.priority !== undefined) data.priority = asString(b.priority) ?? 'normal'
    if (b.pinned !== undefined) data.pinned = b.pinned === true

    const announcement = await db.announcement.update({ where: { id }, data })
    return ok(announcement)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.announcement.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
