import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId } from '@/lib/api-helpers'
import { today } from '@/lib/library/date'

type Ctx = { params: Promise<{ id: string }> }

/** PATCH /api/library/loans/[id] — return a book */
export async function PATCH(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')

    const loan = await db.bookLoan.findUnique({ where: { id } })
    if (!loan) return bad('Peminjaman tidak ditemukan', 404)
    if (loan.status === 'kembali') return bad('Buku ini sudah dikembalikan')

    const updated = await db.bookLoan.update({
      where: { id },
      data: { status: 'kembali', returnDate: today() },
    })
    return ok(updated)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.bookLoan.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
