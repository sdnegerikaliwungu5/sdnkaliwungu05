import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt } from '@/lib/api-helpers'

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

    const today = new Date().toISOString().slice(0, 10)
    const data = loans.map((l) => ({
      id: l.id,
      bookTitle: l.book.title,
      bookCode: l.copyNo ? `${l.book.code}/${l.copyNo}` : l.book.code,
      studentName: l.student.name,
      studentNis: l.student.nis,
      className: l.student.classroom?.name ?? '-',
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

/** POST /api/library/loans { bookId, studentId, days, copyNo? } */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const bookId = asInt(b.bookId)
    const studentId = asInt(b.studentId)
    if (!bookId || !studentId) return bad('Buku dan siswa wajib dipilih')

    const book = await db.book.findUnique({ where: { id: bookId }, include: { loans: true } })
    if (!book) return bad('Buku tidak ditemukan', 404)
    const active = book.loans.filter((l) => l.status === 'dipinjam').length
    if (active >= book.copies) return bad('Stok buku sedang habis dipinjam')
    const copyNo = asInt(b.copyNo)
    if (copyNo !== null) {
      if (copyNo < 1 || copyNo > book.copies) return bad('Nomor eksemplar tidak ada pada buku ini')
      if (book.loans.some((l) => l.status === 'dipinjam' && l.copyNo === copyNo)) return bad('Eksemplar ini masih dipinjam')
    }

    const days = Math.min(60, Math.max(1, asInt(b.days) ?? 14))
    const borrow = new Date().toISOString().slice(0, 10)
    const due = new Date()
    due.setDate(due.getDate() + days)

    const loan = await db.bookLoan.create({
      data: {
        bookId,
        studentId,
        copyNo,
        borrowDate: asString(b.borrowDate) ?? borrow,
        dueDate: `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`,
        status: 'dipinjam',
      },
    })
    return ok(loan, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
