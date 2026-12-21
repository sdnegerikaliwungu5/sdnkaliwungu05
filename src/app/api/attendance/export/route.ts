import { db } from '@/lib/db'
import { bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import { getAttendanceConfig, monthDayInfos, semesterRange, datesInRange, computeDayInfo } from '@/lib/attendance-days'
import { buildExportWorkbook, workbookToBuffer, type PersentaseRow } from '@/lib/attendance-excel'

export const dynamic = 'force-dynamic'

const CODE: Record<string, string> = { hadir: 'H', sakit: 'S', izin: 'I', alpha: 'A' }

/**
 * GET /api/attendance/export?month=YYYY-MM&classId=N
 * → file .xlsx rekap kehadiran 3 sheet:
 *    Bulanan (daftar hadir harian) · Persentase Bulanan · Persentase Semester
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const month = url.searchParams.get('month')?.trim() ?? ''
    const classId = asInt(url.searchParams.get('classId'))

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return bad('Parameter month harus format YYYY-MM')
    if (!classId) return bad('Pilih kelas terlebih dahulu')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)

    const sem = semesterRange(month)
    const [y, mo] = month.split('-').map(Number)
    const lastDay = new Date(y, mo, 0).getDate()
    const from = `${month}-01`
    const to = `${month}-${String(lastDay).padStart(2, '0')}`

    const cfg = await getAttendanceConfig()
    const dayInfos = monthDayInfos(month, cfg)

    const [school, classroom, students, monthRecords, semRecords] = await Promise.all([
      db.school.findUnique({ where: { id: 'school' } }),
      db.classroom.findUnique({ where: { id: classId }, include: { homeroomTeacher: true } }),
      db.student.findMany({
        where: { status: 'Aktif', classId },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, gender: true },
      }),
      db.attendance.findMany({ where: { date: { gte: from, lte: to } } }),
      db.attendance.findMany({ where: { date: { gte: sem.from, lte: sem.to } } }),
    ])

    /* index kehadiran */
    const byStudentMonth = new Map<number, Map<string, string>>()
    for (const r of monthRecords) {
      if (!byStudentMonth.has(r.studentId)) byStudentMonth.set(r.studentId, new Map())
      byStudentMonth.get(r.studentId)!.set(r.date, CODE[r.status] ?? 'A')
    }
    const byStudentSem = new Map<number, Map<string, string>>()
    for (const r of semRecords) {
      if (!byStudentSem.has(r.studentId)) byStudentSem.set(r.studentId, new Map())
      byStudentSem.get(r.studentId)!.set(r.date, CODE[r.status] ?? 'A')
    }

    const excelStudents = students.map((s) => ({
      name: s.name,
      gender: s.gender,
      cells: byStudentMonth.get(s.id) ?? new Map<string, string>(),
    }))

    /* semester: hitung hari efektif semester & rekap per siswa */
    const semDates = datesInRange(sem.from, sem.to)
    const hariBelajar = semDates.filter((d) => computeDayInfo(d, cfg).effective).length
    const semRows: PersentaseRow[] = students.map((s) => {
      const cells = byStudentSem.get(s.id) ?? new Map<string, string>()
      let hadir = 0, sakit = 0, izin = 0, alpha = 0
      for (const code of cells.values()) {
        if (code === 'H') hadir++
        else if (code === 'S') sakit++
        else if (code === 'I') izin++
        else alpha++
      }
      return { name: s.name, hadir, sakit, izin, alpha }
    })

    const wb = buildExportWorkbook(
      {
        month,
        dayInfos,
        students: excelStudents,
        school: {
          name: school?.kopLine3 || school?.name || 'SEKOLAH DASAR',
          academicYear: school?.academicYear ?? '2025/2026',
          principal: school?.principal ?? null,
        },
        homeroom: classroom?.homeroomTeacher
          ? { name: classroom.homeroomTeacher.name, nip: classroom.homeroomTeacher.nip }
          : null,
        className: classroom?.name ?? '-',
      },
      { from: sem.from, to: sem.to, label: sem.label, hariBelajar, rows: semRows }
    )

    const buf = await workbookToBuffer(wb)
    const filename = `Rekap_Kehadiran_Kelas_${classroom?.name ?? classId}_${month}.xlsx`

    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    return handleDbError(e)
  }
}
