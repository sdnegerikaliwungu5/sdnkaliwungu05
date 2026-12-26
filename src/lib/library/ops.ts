/** Aturan pinjam, kembali, dan kunjungan; dipakai API petugas dan sinkronisasi mode pengunjung */
import { db } from '@/lib/db'
import { asString, asInt } from '@/lib/api-helpers'
import { today, nowTime, addDays } from '@/lib/library/date'

type Failure = { error: string; status: number }
const fail = (error: string, status = 400): Failure => ({ error, status })

/** waktu kejadian di perangkat, hanya untuk catatan yang dibuat saat offline */
export interface Stamp {
  date: string
  time: string
  clientId: string
}

export async function createLoan(b: Record<string, unknown>, stamp?: Stamp) {
  const bookId = asInt(b.bookId)
  const studentId = asInt(b.studentId)
  const borrowerName = studentId ? null : (asString(b.borrowerName)?.slice(0, 80) ?? null)
  if (!bookId || (!studentId && !borrowerName)) return fail('Buku dan peminjam wajib diisi')
  if (studentId) {
    const student = await db.student.findUnique({ where: { id: studentId }, select: { status: true } })
    if (!student) return fail('Siswa tidak ditemukan', 404)
    if (student.status !== 'Aktif') return fail('Hanya siswa aktif. Pinjamkan sebagai peminjam Umum')
  }

  const book = await db.book.findUnique({ where: { id: bookId }, include: { loans: true } })
  if (!book) return fail('Buku tidak ditemukan', 404)
  const active = book.loans.filter((l) => l.status === 'dipinjam').length
  if (active >= book.copies) return fail('Stok buku sedang habis dipinjam')
  const copyNo = asInt(b.copyNo)
  if (copyNo !== null) {
    if (copyNo < 1 || copyNo > book.copies) return fail('Nomor eksemplar tidak ada pada buku ini')
    if (book.loans.some((l) => l.status === 'dipinjam' && l.copyNo === copyNo)) return fail('Eksemplar ini masih dipinjam')
  }

  const days = asInt(b.days) === 7 ? 7 : 14
  const date = stamp?.date ?? today()
  const loan = await db.bookLoan.create({
    data: {
      bookId,
      studentId,
      borrowerName,
      copyNo,
      borrowDate: stamp ? date : (asString(b.borrowDate) ?? date),
      dueDate: addDays(date, days),
      status: 'dipinjam',
      clientId: stamp?.clientId ?? null,
    },
  })
  return { loan }
}

export async function returnLoan(id: number, date = today()) {
  const loan = await db.bookLoan.findUnique({ where: { id } })
  if (!loan) return fail('Peminjaman tidak ditemukan', 404)
  if (loan.status === 'kembali') return fail('Buku ini sudah dikembalikan')
  return { loan: await db.bookLoan.update({ where: { id }, data: { status: 'kembali', returnDate: date } }) }
}

export async function createVisit(b: Record<string, unknown>, stamp?: Stamp, archivedYear: string | null = null) {
  const kind = b.kind === 'rombongan' ? 'rombongan' : 'individu'
  const name = asString(b.name)?.slice(0, 80)
  if (!name) return fail(kind === 'rombongan' ? 'Kelas wajib dipilih' : 'Nama wajib diisi')
  const count = kind === 'rombongan' ? asInt(b.count) : 1
  if (!count || count < 1 || count > 500) return fail('Jumlah pengunjung tidak valid')

  const visit = await db.libraryVisit.create({
    data: {
      kind,
      name,
      count,
      detail: asString(b.detail)?.slice(0, 80) ?? null,
      purpose: asString(b.purpose)?.slice(0, 80) ?? null,
      date: stamp?.date ?? today(),
      time: stamp?.time ?? nowTime(),
      clientId: stamp?.clientId ?? null,
      archivedYear,
    },
  })
  return { visit }
}
