import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asDateOrNull } from '@/lib/api-helpers'
import { buildLetterNumber, hasOneSequenceToken, letterSettings, sequenceOf } from '@/lib/letter-sequence'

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

    const existing = await db.letter.findUnique({ where: { id } })
    if (!existing) return bad('Surat tidak ditemukan', 404)
    const date = typeof data.date === 'string' ? data.date : existing.date
    const sent = asString(b.number)
    const changed = sent && sent !== existing.number ? sent : null
    if (changed && !hasOneSequenceToken(changed)) return bad('Nomor surat harus memuat satu {NOMOR}')
    const template = changed ?? existing.numberTemplate
    // susun ulang bila teks nomor atau tanggalnya berubah
    if (template && (template !== existing.numberTemplate || date !== existing.date)) {
      const year = existing.date.slice(0, 4)
      const keep = date.startsWith(year) ? sequenceOf(existing, (await letterSettings()).format, year) : null
      Object.assign(data, await buildLetterNumber(date, { template, keep, excludeId: id }))
    }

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
