/** Perhitungan mode pengunjung di perangkat: data unduhan + catatan yang belum terkirim. Tanpa API browser. */
import { addDays } from './date'
import { parseBookCode } from './qr'

export interface KioskBook {
  id: number
  code: string
  title: string
  author: string
  category: string
  isbn: string | null
  description: string | null
  copies: number
  coverVersion: number
}

export interface KioskLoan {
  id: number
  /** terisi untuk peminjaman yang dicatat di perangkat ini dan belum terkirim */
  clientId?: string
  bookId: number
  copyNo: number | null
  studentName: string
  className: string
  borrowDate: string
  dueDate: string
}

export interface KioskStudent {
  id: number
  name: string
  nis: string
  className: string
}

export interface Snapshot {
  generatedAt: string
  schoolName: string
  books: KioskBook[]
  loans: KioskLoan[]
  students: KioskStudent[]
  classes: { id: number; name: string; studentCount: number }[]
}

export type OpType = 'borrow' | 'return' | 'visit'

export interface Op {
  id: string
  type: OpType
  /** waktu kejadian: ISO untuk urutan, date/time dalam WIB */
  at: string
  date: string
  time: string
  data: Record<string, unknown>
  /** keterangan untuk petugas */
  label: string
  /** terisi bila server menolak; catatan seperti ini tidak dikirim lagi */
  error?: string
}

/** pinjaman aktif setelah catatan yang menunggu kiriman diperhitungkan */
export function activeLoans(snapshot: Snapshot, ops: Op[]): KioskLoan[] {
  let loans = [...snapshot.loans]
  for (const op of ops) {
    if (op.error) continue
    const d = op.data
    if (op.type === 'borrow') {
      const student = snapshot.students.find((s) => s.id === d.studentId)
      loans.push({
        id: 0,
        clientId: op.id,
        bookId: Number(d.bookId),
        copyNo: typeof d.copyNo === 'number' ? d.copyNo : null,
        studentName: student?.name ?? String(d.borrowerName ?? '-'),
        className: student ? `Kelas ${student.className}` : 'Umum',
        borrowDate: op.date,
        dueDate: addDays(op.date, d.days === 7 ? 7 : 14),
      })
    } else if (op.type === 'return') {
      loans = loans.filter((l) => (d.loanClientId ? l.clientId !== d.loanClientId : l.id !== d.loanId))
    }
  }
  return loans
}

export function withAvailability(books: KioskBook[], loans: KioskLoan[]) {
  const out = new Map<number, number>()
  for (const l of loans) out.set(l.bookId, (out.get(l.bookId) ?? 0) + 1)
  return books.map((b) => ({ ...b, available: Math.max(0, b.copies - (out.get(b.id) ?? 0)) }))
}

/** padanan GET /api/library/scan di perangkat */
export function lookupCopy(snapshot: Snapshot, ops: Op[], raw: string, today: string) {
  const parsed = parseBookCode(raw)
  if (!parsed) throw new Error('Kode kosong')
  const book = snapshot.books.find((b) => b.code === parsed.code)
  if (!book) throw new Error(`Buku dengan kode "${parsed.code}" tidak ditemukan`)
  const copyNo = parsed.copyNo ?? (book.copies === 1 ? 1 : null)
  if (copyNo === null) throw new Error(`Buku ini punya ${book.copies} eksemplar, tambahkan nomornya, cth. ${book.code}/1`)

  const loans = activeLoans(snapshot, ops).filter((l) => l.bookId === book.id)
  const view = (l: KioskLoan) => ({ ...l, overdue: l.dueDate < today })
  const loan = loans.find((l) => l.copyNo === copyNo)
  if (!loan && (copyNo < 1 || copyNo > book.copies)) throw new Error(`Eksemplar nomor ${copyNo} tidak ada pada buku ini`)

  return {
    book: { id: book.id, code: book.code, title: book.title, author: book.author },
    copyNo,
    available: Math.max(0, book.copies - loans.length),
    loan: loan ? view(loan) : null,
    manualLoans: loans.filter((l) => l.copyNo === null).map(view),
  }
}
