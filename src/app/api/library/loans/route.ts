import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt } from '@/lib/api-helpers'
import { today as todayWib, addDays } from '@/lib/library/date'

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
    const b = await req.json()
    const bookId = asInt(b.bookId)
    const studentId = asInt(b.studentId)
    const borrowerName = studentId ? null : (asString(b.borrowerName)?.slice(0, 80) ?? null)
    if (!bookId || (!studentId && !borrowerName)) return bad('Buku dan peminjam wajib diisi')
    if (studentId) {
      const student = await db.student.findUnique({ where: { id: studentId }, select: { status: true } })
      if (!student) return bad('Siswa tidak ditemukan', 404)
      if (student.status !== 'Aktif') return bad('Hanya siswa aktif. Pinjamkan sebagai peminjam Umum')
    }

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
    const borrow = asString(b.borrowDate) ?? todayWib()
    const loan = await db.bookLoan.create({
      data: {
        bookId,
        studentId,
        borrowerName,
        copyNo,
        borrowDate: borrow,
        dueDate: addDays(todayWib(), days),
        status: 'dipinjam',
      },
    })
    return ok(loan, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
