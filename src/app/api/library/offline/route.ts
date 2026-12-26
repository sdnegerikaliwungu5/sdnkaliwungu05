import { db } from '@/lib/db'
import { ok, handleDbError } from '@/lib/api-helpers'
import { today } from '@/lib/library/date'

/** GET → semua data yang dibutuhkan mode pengunjung agar bisa jalan tanpa internet */
export async function GET() {
  try {
    const [school, books, loans, students, classes] = await Promise.all([
      db.school.findUnique({ where: { id: 'school' }, select: { name: true } }),
      db.book.findMany({
        orderBy: { title: 'asc' },
        select: { id: true, code: true, title: true, author: true, category: true, isbn: true, description: true, copies: true, coverVersion: true },
      }),
      db.bookLoan.findMany({
        where: { status: 'dipinjam' },
        orderBy: { borrowDate: 'asc' },
        include: { student: { select: { name: true, classroom: { select: { name: true } } } } },
      }),
      db.student.findMany({
        where: { status: 'Aktif' },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, nis: true, classroom: { select: { name: true } } },
      }),
      db.classroom.findMany({
        orderBy: [{ level: 'asc' }, { name: 'asc' }],
        include: { _count: { select: { students: { where: { status: 'Aktif' } } } } },
      }),
    ])

    return ok({
      generatedAt: today(),
      schoolName: school?.name ?? '',
      books,
      loans: loans.map((l) => ({
        id: l.id,
        bookId: l.bookId,
        copyNo: l.copyNo,
        studentName: l.student?.name ?? l.borrowerName ?? '-',
        className: l.student ? `Kelas ${l.student.classroom?.name ?? '-'}` : 'Umum',
        borrowDate: l.borrowDate,
        dueDate: l.dueDate,
      })),
      students: students.map((s) => ({ id: s.id, name: s.name, nis: s.nis, className: s.classroom?.name ?? '-' })),
      classes: classes.map((c) => ({ id: c.id, name: c.name, studentCount: c._count.students })),
    })
  } catch (e) {
    return handleDbError(e)
  }
}
