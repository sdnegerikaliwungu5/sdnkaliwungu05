import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import { getAttendanceConfig, monthDayInfos } from '@/lib/attendance-days'

/**
 * GET /api/attendance/recap?month=YYYY-MM&classId=N
 * → rekap daftar hadir bulanan per siswa + ringkasan per hari + info hari efektif.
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

    const from = `${month}-01`
    const [year, mon] = month.split('-').map(Number)
    const lastDay = new Date(year, mon, 0).getDate() // hari terakhir bulan (1..31)
    const to = `${month}-${String(lastDay).padStart(2, '0')}`

    const cfg = await getAttendanceConfig()
    const dayInfos = monthDayInfos(month, cfg)
    const effectiveCount = dayInfos.filter((d) => d.effective).length

    const [students, records] = await Promise.all([
      db.student.findMany({
        where: { status: 'Aktif', classId },
        orderBy: { name: 'asc' },
        select: { id: true, nis: true, name: true, gender: true },
      }),
      db.attendance.findMany({ where: { date: { gte: from, lte: to } } }),
    ])

    // index kehadiran per siswa
    const byStudent = new Map<number, Map<string, string>>()
    for (const r of records) {
      if (!byStudent.has(r.studentId)) byStudent.set(r.studentId, new Map())
      byStudent.get(r.studentId)!.set(r.date, r.status)
    }

    const dayMap = new Map<string, { hadir: number; sakit: number; izin: number; alpha: number }>()
    const emptyDay = () => ({ hadir: 0, sakit: 0, izin: 0, alpha: 0 })

    const rows = students.map((s) => {
      const detail = byStudent.get(s.id) ?? new Map<string, string>()
      let hadir = 0
      let sakit = 0
      let izin = 0
      let alpha = 0
      const details: { date: string; status: string }[] = []
      for (const [date, status] of [...detail.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        details.push({ date, status })
        if (!dayMap.has(date)) dayMap.set(date, emptyDay())
        const d = dayMap.get(date)!
        if (status === 'hadir') { hadir++; d.hadir++ }
        else if (status === 'sakit') { sakit++; d.sakit++ }
        else if (status === 'izin') { izin++; d.izin++ }
        else { alpha++; d.alpha++ }
      }
      const recorded = hadir + sakit + izin + alpha
      return {
        id: s.id,
        nis: s.nis,
        name: s.name,
        gender: s.gender,
        hadir,
        sakit,
        izin,
        alpha,
        recorded,
        rate: recorded ? Math.round((hadir / recorded) * 100) : null,
        details,
      }
    })

    const daySummary = [...dayMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, c]) => ({ date, ...c, total: c.hadir + c.sakit + c.izin + c.alpha }))

    const totals = rows.reduce(
      (acc, r) => ({
        hadir: acc.hadir + r.hadir,
        sakit: acc.sakit + r.sakit,
        izin: acc.izin + r.izin,
        alpha: acc.alpha + r.alpha,
      }),
      { hadir: 0, sakit: 0, izin: 0, alpha: 0 }
    )
    const totalRecorded = totals.hadir + totals.sakit + totals.izin + totals.alpha

    return ok({
      month,
      classId,
      students: rows,
      daySummary,
      totals: {
        ...totals,
        recordedDays: daySummary.length,
        rate: totalRecorded ? Math.round((totals.hadir / totalRecorded) * 100) : null,
      },
      // info hari efektif bulan ini
      effectiveDays: dayInfos.map((d) => ({
        date: d.date,
        effective: d.effective,
        holidayName: d.holidayName,
        dayName: d.dayName,
      })),
      effectiveCount,
      schoolDays: [...cfg.schoolDays].sort((a, b) => a - b),
    })
  } catch (e) {
    return handleDbError(e)
  }
}
