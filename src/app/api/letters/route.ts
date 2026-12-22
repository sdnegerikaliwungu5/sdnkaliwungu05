import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asDateOrNull } from '@/lib/api-helpers'
import { buildLetterNumber, hasOneSequenceToken } from '@/lib/letter-sequence'

/** GET /api/letters?year=&q=&type=&status= — terbaru di atas */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const type = url.searchParams.get('type') ?? ''
    const status = url.searchParams.get('status') ?? ''

    const year = url.searchParams.get('year') ?? ''

    const where: Record<string, unknown> = {}
    if (/^\d{4}$/.test(year)) where.date = { startsWith: year }
    if (q) {
      where.OR = [{ title: { contains: q } }, { number: { contains: q } }, { recipient: { contains: q } }]
    }
    if (type) where.type = type
    if (status) where.status = status

    const [letters, dates] = await Promise.all([
      db.letter.findMany({ where, orderBy: [{ date: 'desc' }, { sequence: 'desc' }, { id: 'desc' }] }),
      db.letter.findMany({ select: { date: true } }),
    ])
    const years = [...new Set(dates.map((d) => d.date.slice(0, 4)))]
    return ok({ data: letters, total: letters.length, years })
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

    // nomor mengikuti format sekolah atau tulisan sendiri; keduanya memuat nomor urut
    const date = asDateOrNull(b.date) ?? new Date().toISOString().slice(0, 10)
    const template = asString(b.number)
    if (template && !hasOneSequenceToken(template)) return bad('Nomor surat harus memuat satu {NOMOR}')
    const numbering = await buildLetterNumber(date, { template })

    const letter = await db.letter.create({
      data: {
        ...numbering,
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
