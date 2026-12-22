import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asDateOrNull } from '@/lib/api-helpers'
import { nextLetterNumber } from '@/lib/letter-sequence'

/** GET /api/letters?q=&type=&status= */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const type = url.searchParams.get('type') ?? ''
    const status = url.searchParams.get('status') ?? ''

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = [{ title: { contains: q } }, { number: { contains: q } }, { recipient: { contains: q } }]
    }
    if (type) where.type = type
    if (status) where.status = status

    const letters = await db.letter.findMany({ where, orderBy: { date: 'desc' } })
    return ok({ data: letters, total: letters.length })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const title = asString(b.title)
    const recipient = asString(b.recipient)
    const type = asString(b.type)
    if (!title || !recipient || !type) return bad('Judul, penerima, dan jenis surat wajib diisi')

    // nomor otomatis mengikuti format sekolah; boleh diisi manual
    const date = asDateOrNull(b.date) ?? new Date().toISOString().slice(0, 10)
    const number = asString(b.number) ?? (await nextLetterNumber(date))

    const letter = await db.letter.create({
      data: {
        number,
        title,
        type,
        recipient,
        content: asString(b.content) ?? '',
        status: asString(b.status) ?? 'draft',
        date,
      },
    })
    return ok(letter, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
