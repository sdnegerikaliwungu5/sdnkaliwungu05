import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId } from '@/lib/api-helpers'
import { returnLoan } from '@/lib/library/ops'

type Ctx = { params: Promise<{ id: string }> }

/** PATCH /api/library/loans/[id] — return a book */
export async function PATCH(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')

    const result = await returnLoan(id)
    if ('error' in result) return bad(result.error, result.status)
    return ok(result.loan)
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
