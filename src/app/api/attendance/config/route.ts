import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import { getAttendanceConfig, datesInRange, computeDayInfo } from '@/lib/attendance-days'

/**
 * GET /api/attendance/config
 * → { schoolDays: number[], holidays: {id,date,name}[], effectiveCount? }
 * effectiveCount (opsional ?month=YYYY-MM): jumlah hari efektif bulan tsb.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const month = url.searchParams.get('month')?.trim() ?? ''

    const [cfg, holidays] = await Promise.all([
      getAttendanceConfig(),
      db.holiday.findMany({ orderBy: { date: 'asc' } }),
    ])

    let effectiveCount: number | null = null
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      const [y, mo] = month.split('-').map(Number)
      const last = new Date(y, mo, 0).getDate()
      let n = 0
      for (let d = 1; d <= last; d++) {
        if (computeDayInfo(`${month}-${String(d).padStart(2, '0')}`, cfg).effective) n++
      }
      effectiveCount = n
    }

    return ok({
      schoolDays: [...cfg.schoolDays].sort((a, b) => a - b),
      holidays: holidays.map((h) => ({ id: h.id, date: h.date, name: h.name })),
      effectiveCount,
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * PUT /api/attendance/config — simpan hari masuk & daftar libur (replace-all per field).
 * Body: { schoolDays?: number[], holidays?: {date: string, name: string}[] }
 */
export async function PUT(req: Request) {
  try {
    const b = await req.json()

    /* ---- hari masuk ---- */
    if (Array.isArray(b?.schoolDays)) {
      const days = [...new Set((b.schoolDays as unknown[]).map((d) => Number(d)))]
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        .sort((a, b2) => a - b2)
      if (!days.length) return bad('Pilih minimal satu hari masuk sekolah')
      await db.attendanceConfig.upsert({
        where: { id: 'attendance' },
        update: { schoolDays: JSON.stringify(days) },
        create: { id: 'attendance', schoolDays: JSON.stringify(days) },
      })
    }

    /* ---- hari libur (ganti seluruhnya bila dikirim) ---- */
    if (Array.isArray(b?.holidays)) {
      const seen = new Set<string>()
      const clean: { date: string; name: string }[] = []
      for (const h of b.holidays as { date?: unknown; name?: unknown }[]) {
        const date = String(h?.date ?? '').trim()
        const name = String(h?.name ?? '').trim()
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
        if (!name) continue
        if (seen.has(date)) continue
        seen.add(date)
        clean.push({ date, name: name.slice(0, 120) })
      }
      if (clean.length > 500) return bad('Maksimal 500 hari libur')

      await db.$transaction([
        db.holiday.deleteMany({}),
        ...(clean.length ? [db.holiday.createMany({ data: clean })] : []),
      ])
    }

    const [cfg, holidays] = await Promise.all([
      getAttendanceConfig(),
      db.holiday.findMany({ orderBy: { date: 'asc' } }),
    ])
    return ok({
      schoolDays: [...cfg.schoolDays].sort((a, b) => a - b),
      holidays: holidays.map((h) => ({ id: h.id, date: h.date, name: h.name })),
    })
  } catch (e) {
    return handleDbError(e)
  }
}
