import { db } from '@/lib/db'
import { ok, bad, notFound, handleDbError, parseId } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

/** GET → gambar sampul. Alamatnya memakai ?v=versi sehingga boleh disimpan lama di browser. */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    const cover = id ? await db.bookCover.findUnique({ where: { bookId: id } }) : null
    if (!cover) return notFound('Sampul')
    return new Response(new Uint8Array(Buffer.from(cover.data, 'base64')), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' },
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/** PUT { image: data URL JPEG | null } → pasang atau hapus sampul */
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const { image } = await req.json()

    if (image === null) {
      await db.bookCover.deleteMany({ where: { bookId: id } })
      await db.book.update({ where: { id }, data: { coverVersion: 0 } })
      return ok({ coverVersion: 0 })
    }
    const match = typeof image === 'string' ? image.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/) : null
    if (!match) return bad('Format sampul tidak dikenali')
    if (match[1].length > 200_000) return bad('Gambar sampul terlalu besar')

    const coverVersion = Math.floor(Date.now() / 1000)
    await db.book.update({ where: { id }, data: { coverVersion } })
    await db.bookCover.upsert({ where: { bookId: id }, create: { bookId: id, data: match[1] }, update: { data: match[1] } })
    return ok({ coverVersion })
  } catch (e) {
    return handleDbError(e)
  }
}
