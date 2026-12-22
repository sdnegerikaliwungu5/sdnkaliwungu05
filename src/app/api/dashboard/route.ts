import { ppdbYearOf } from '@/lib/ppdb'
import { subjectsForClass } from '@/lib/class-subjects'
import { db } from '@/lib/db'
import { ok, handleDbError } from '@/lib/api-helpers'
import { tpInPeriod } from '@/lib/tp-period'

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** GET /api/dashboard — everything the dashboard needs in one round-trip */
export async function GET() {
  try {
    const school = await db.school.findUnique({ where: { id: 'school' } })

    const [totalStudents, totalTeachers, classes, studentsByClass] = await Promise.all([
      db.student.count({ where: { status: 'Aktif' } }),
      db.teacher.count(),
      db.classroom.findMany({
        orderBy: [{ level: 'desc' }, { name: 'asc' }],
        include: { _count: { select: { students: { where: { status: 'Aktif' } } } } },
      }),
      db.student.groupBy({ by: ['classId'], where: { status: 'Aktif' }, _count: true }),
    ])

    /* ---- attendance today ---- */
    const today = toISO(new Date())
    const todayRecords = await db.attendance.findMany({ where: { date: today }, include: { student: { include: { classroom: true } } } })
    const filledClasses = [...new Set(todayRecords.map((r) => r.student.classroom?.name).filter(Boolean))] as string[]
    const allClassNames = classes.map((c) => c.name)
    const attendanceToday = {
      date: today,
      total: todayRecords.length,
      hadir: todayRecords.filter((r) => r.status === 'hadir').length,
      sakit: todayRecords.filter((r) => r.status === 'sakit').length,
      izin: todayRecords.filter((r) => r.status === 'izin').length,
      alpha: todayRecords.filter((r) => r.status === 'alpha').length,
      filledClasses,
      notFilledClasses: allClassNames.filter((c) => !filledClasses.includes(c)),
    }

    /* ---- attendance trend: last 7 school days ---- */
    const days: string[] = []
    const cursor = new Date()
    while (days.length < 7) {
      if (cursor.getDay() >= 1 && cursor.getDay() <= 5) days.push(toISO(cursor))
      cursor.setDate(cursor.getDate() - 1)
    }
    days.reverse()
    const trendRecords = await db.attendance.findMany({ where: { date: { in: days } } })
    const attendanceTrend = days.map((d) => {
      const recs = trendRecords.filter((r) => r.date === d)
      return {
        date: d,
        rate: recs.length ? Math.round((recs.filter((r) => r.status === 'hadir').length / recs.length) * 100) : 0,
        total: recs.length,
      }
    })

    /* ---- finance this month ---- */
    const month = today.slice(0, 7)
    const monthTx = await db.financeTransaction.findMany({ where: { date: { startsWith: month } } })
    const finance = {
      month,
      income: monthTx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0),
      expense: monthTx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0),
    }
    finance.balance = finance.income - finance.expense

    /* ---- savings ---- */
    const savingsTx = await db.savingsTransaction.findMany()
    const savingsTotal = savingsTx.reduce((a, t) => a + (t.type === 'setor' ? t.amount : -t.amount), 0)
    const savingsAccounts = new Set(savingsTx.map((t) => t.studentId)).size

    /* ---- library ---- */
    const [totalBookCopies, bookCount] = await Promise.all([
      db.book.aggregate({ _sum: { copies: true } }),
      db.book.count(),
    ])
    const activeLoans = await db.bookLoan.findMany({ where: { status: 'dipinjam' } })
    const library = {
      books: bookCount,
      copies: totalBookCopies._sum.copies ?? 0,
      activeLoans: activeLoans.length,
      overdue: activeLoans.filter((l) => l.dueDate < today).length,
    }

    /* ---- ppdb ---- */
    const ppdbCounts = await db.ppdbApplicant.groupBy({ by: ['status'], where: { academicYear: ppdbYearOf(school) }, _count: true })
    const ppdb = {
      open: school?.ppdbOpen ?? false,
      total: ppdbCounts.reduce((a, c) => a + c._count, 0),
      menunggu: ppdbCounts.find((c) => c.status === 'Menunggu')?._count ?? 0,
      diterima: ppdbCounts.find((c) => c.status === 'Diterima')?._count ?? 0,
    }

    /* ---- announcements ---- */
    const announcements = await db.announcement.findMany({
      orderBy: [{ pinned: 'desc' }, { date: 'desc' }],
      take: 3,
    })

    /* ---- grade completion (semester ini) ---- */
    const semester = school?.semester ?? '1'
    const academicYear = school?.academicYear ?? '2025/2026'
    const [tpScoreRows, sgRows, activeStudents, rooms, tps] = await Promise.all([
      db.tpScore.findMany({ where: { value: { not: null } }, select: { studentId: true, tpId: true } }),
      db.subjectGrade.findMany({
        where: { semester, academicYear, OR: [{ sts: { not: null } }, { sas: { not: null } }] },
        select: { studentId: true, subjectId: true },
      }),
      db.student.findMany({ where: { status: 'Aktif' }, select: { id: true, classId: true } }),
      db.classroom.findMany({ select: { id: true } }),
      db.learningObjective.findMany({ where: tpInPeriod(academicYear, semester), select: { id: true, subjectId: true } }),
    ])
    // pasangan (siswa, mapel) yang sudah punya nilai apa pun (TP / STS / SAS)
    const tpSubject = new Map(tps.map((t) => [t.id, t.subjectId]))
    const gradedPairs = new Set<string>()
    for (const r of tpScoreRows) {
      const subjectId = tpSubject.get(r.tpId)
      if (subjectId) gradedPairs.add(`${r.studentId}:${subjectId}`)
    }
    for (const r of sgRows) gradedPairs.add(`${r.studentId}:${r.subjectId}`)
    const perClass = new Map(
      await Promise.all(rooms.map(async (r) => [r.id, (await subjectsForClass(r.id, academicYear)).length] as const))
    )
    const expected = activeStudents.reduce((n, s) => n + (perClass.get(s.classId ?? 0) ?? 0), 0)
    const gradeCompletion = expected ? Math.min(100, Math.round((gradedPairs.size / expected) * 100)) : 0

    return ok({
      school,
      counts: {
        students: totalStudents,
        teachers: totalTeachers,
        classes: classes.length,
        boys: 0,
        girls: 0,
      },
      classes: classes.map((c) => ({ id: c.id, name: c.name, level: c.level, studentCount: c._count.students })),
      attendanceToday,
      attendanceTrend,
      finance,
      savings: { total: savingsTotal, accounts: savingsAccounts },
      library,
      ppdb,
      announcements,
      grades: { completion: gradeCompletion, semester, academicYear },
    })
  } catch (e) {
    return handleDbError(e)
  }
}
