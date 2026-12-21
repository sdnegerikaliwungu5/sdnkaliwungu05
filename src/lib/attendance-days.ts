import { db } from '@/lib/db'

/**
 * Utilitas hari efektif Lahseko:
 * - hari masuk sekolah per minggu (Senin–Jumat dst., disimpan di AttendanceConfig)
 * - hari libur (nasional/khusus) di tabel Holiday
 * Hari efektif = hari masuk DAN bukan hari libur.
 */

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
export const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

export interface AttendanceConfigData {
  /** hari masuk sekolah, nilai getDay() 0=Minggu .. 6=Sabtu */
  schoolDays: number[]
  /** tanggal libur → keterangan */
  holidayMap: Map<string, string>
}

export interface DayInfo {
  date: string // YYYY-MM-DD
  dow: number // 0..6
  dayName: string
  effective: boolean
  holidayName: string | null
  reason: string | null // alasan kenapa tidak efektif
}

/** Baca konfigurasi hari efektif (default Senin–Jumat bila belum diatur). */
export async function getAttendanceConfig(): Promise<AttendanceConfigData> {
  const [config, holidays] = await Promise.all([
    db.attendanceConfig.findUnique({ where: { id: 'attendance' } }),
    db.holiday.findMany({ orderBy: { date: 'asc' } }),
  ])

  let schoolDays = [1, 2, 3, 4, 5]
  if (config?.schoolDays) {
    try {
      const parsed = JSON.parse(config.schoolDays) as number[]
      if (Array.isArray(parsed) && parsed.length) {
        schoolDays = parsed.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        if (!schoolDays.length) schoolDays = [1, 2, 3, 4, 5]
      }
    } catch {
      /* pakai default */
    }
  }

  const holidayMap = new Map<string, string>()
  for (const h of holidays) holidayMap.set(h.date, h.name)

  return { schoolDays, holidayMap }
}

/** Hitung info satu tanggal. */
export function computeDayInfo(date: string, cfg: AttendanceConfigData): DayInfo {
  const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) {
    return { date, dow: 0, dayName: '-', effective: false, holidayName: null, reason: 'Tanggal tidak valid' }
  }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const dow = d.getDay()
  const dayName = DAY_NAMES[dow]
  const holidayName = cfg.holidayMap.get(date) ?? null
  const isSchoolDay = cfg.schoolDays.includes(dow)
  const effective = isSchoolDay && !holidayName
  let reason: string | null = null
  if (holidayName) reason = `Libur: ${holidayName}`
  else if (!isSchoolDay) reason = `${dayName} bukan hari masuk sekolah`
  return { date, dow, dayName, effective, holidayName, reason }
}

/** Semua tanggal satu bulan (YYYY-MM) + status efektifnya. */
export function monthDayInfos(month: string, cfg: AttendanceConfigData): DayInfo[] {
  const m = month.match(/^(\d{4})-(0[1-9]|1[0-2])$/)
  if (!m) return []
  const [y, mo] = [Number(m[1]), Number(m[2])]
  const last = new Date(y, mo, 0).getDate()
  const out: DayInfo[] = []
  for (let d = 1; d <= last; d++) {
    out.push(computeDayInfo(`${month}-${String(d).padStart(2, '0')}`, cfg))
  }
  return out
}

/** Rentang semester (Ganjil: Juli–Desember, Genap: Januari–Juni) dari sebuah bulan. */
export function semesterRange(month: string): { from: string; to: string; label: string } {
  const [y, mo] = month.split('-').map(Number)
  if (mo >= 7) {
    return { from: `${y}-07-01`, to: `${y}-12-31`, label: `Ganjil ${y}/${y + 1}` }
  }
  return { from: `${y - 1}-01-01`, to: `${y}-06-30`, label: `Genap ${y - 1}/${y}` }
}

/** Semua tanggal dalam rentang [from, to] (inklusif) — aman untuk ~1 tahun. */
export function datesInRange(from: string, to: string): string[] {
  const out: string[] = []
  const m1 = from.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const m2 = to.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m1 || !m2) return out
  let cur = new Date(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]))
  const end = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]))
  let guard = 0
  while (cur <= end && guard < 500) {
    out.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`)
    cur.setDate(cur.getDate() + 1)
    guard++
  }
  return out
}
