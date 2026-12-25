import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import { today as todayWib } from '@/lib/library/date'
import { parseBookCode } from '@/lib/library/qr'

/** GET /api/library/scan?code=BUKU:BK-001:2 → buku, eksemplar, dan status pinjamnya */
export async function GET(req: Request) {
  try {
    const parsed = parseBookCode(new URL(req.url).searchParams.get('code') ?? '')
    if (!parsed) return bad('Kode kosong')

    const book = await db.book.findUnique({
      where: { code: parsed.code },
      include: {
        loans: {
          where: { status: 'dipinjam' },
          include: { student: { select: { name: true, nis: true, classroom: { select: { name: true } } } } },
          orderBy: { borrowDate: 'asc' },
        },
      },
    })
    if (!book) return bad(`Buku dengan kode "${parsed.code}" tidak ditemukan`, 404)

    const copyNo = parsed.copyNo ?? (book.copies === 1 ? 1 : null)
    if (copyNo === null) {
      return bad(`Buku ini punya ${book.copies} eksemplar, tambahkan nomornya, cth. ${book.code}/1`)
    }

    const today = todayWib()
    const view = (l: (typeof book.loans)[number]) => ({
      id: l.id,
      studentName: l.student?.name ?? l.borrowerName ?? '-',
      className: l.student ? `Kelas ${l.student.classroom?.name ?? '-'}` : 'Umum',
      borrowDate: l.borrowDate,
      dueDate: l.dueDate,
      overdue: l.dueDate < today,
    })
    const loan = book.loans.find((l) => l.copyNo === copyNo)
    // label eksemplar yang sudah dikurangi dari stok hanya boleh dipakai untuk mengembalikan
    if (!loan && (copyNo < 1 || copyNo > book.copies)) return bad(`Eksemplar nomor ${copyNo} tidak ada pada buku ini`)

    return ok({
      book: { id: book.id, code: book.code, title: book.title, author: book.author },
      copyNo,
      available: Math.max(0, book.copies - book.loans.length),
      loan: loan ? view(loan) : null,
      // pinjaman yang dicatat manual (tanpa nomor eksemplar)
      manualLoans: book.loans.filter((l) => l.copyNo === null).map(view),
    })
  } catch (e) {
    return handleDbError(e)
  }
}
