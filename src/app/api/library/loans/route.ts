import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import { today as todayWib } from '@/lib/library/date'
import { createLoan } from '@/lib/library/ops'

/** GET /api/library/loans?status=dipinjam|kembali|'' (all) → loans with book+student */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const status = url.searchParams.get('status') ?? ''

    const loans = await db.bookLoan.findMany({
      where: status ? { status } : {},
      include: {
        book: { select: { title: true, code: true, category: true } },
        student: {
          select: { name: true, nis: true, classroom: { select: { name: true } } },
        },
      },
      orderBy: { borrowDate: 'desc' },
    })

    const today = todayWib()
    const data = loans.map((l) => ({
      id: l.id,
      bookTitle: l.book.title,
      bookCode: l.copyNo ? `${l.book.code}/${l.copyNo}` : l.book.code,
      borrowerType: l.student ? ('siswa' as const) : ('umum' as const),
      studentName: l.student?.name ?? l.borrowerName ?? '-',
      studentNis: l.student?.nis ?? '',
      className: l.student?.classroom?.name ?? '-',
      borrowDate: l.borrowDate,
      dueDate: l.dueDate,
      returnDate: l.returnDate,
      status: l.status,
      overdue: l.status === 'dipinjam' && l.dueDate < today,
    }))
    return ok({ data, total: data.length })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/library/loans { bookId, studentId | borrowerName, days, copyNo? } */
export async function POST(req: Request) {
  try {
    const result = await createLoan(await req.json())
    if ('error' in result) return bad(result.error, result.status)
    return ok(result.loan, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
