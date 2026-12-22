import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asDateOrNull } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.title !== undefined) data.title = asString(b.title) ?? ''
    if (b.recipient !== undefined) data.recipient = asString(b.recipient) ?? ''
    if (b.content !== undefined) data.content = asString(b.content) ?? ''
    if (b.type !== undefined) data.type = asString(b.type) ?? 'keterangan'
    if (b.status !== undefined) data.status = asString(b.status) ?? 'draft'
    if (b.date !== undefined) data.date = asDateOrNull(b.date) ?? undefined

    if (asString(b.number)) data.number = asString(b.number)

    const letter = await db.letter.update({ where: { id }, data })
    return ok(letter)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.letter.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
