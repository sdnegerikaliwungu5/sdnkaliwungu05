/** Deret data grafik peminjaman & kunjungan */
import { addDays } from './date'

export interface StatPoint {
  key: string
  label: string
  loans: number
  visitors: number
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** 7/30 = per hari, 365 = 12 bulan terakhir */
export function buildSeries(
  today: string,
  range: 7 | 30 | 365,
  loanDates: string[],
  visits: { date: string; count: number }[]
): StatPoint[] {
  const monthly = range === 365
  const [year, month] = today.split('-').map(Number)
  const keys = monthly
    ? Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7))
    : Array.from({ length: range }, (_, i) => addDays(today, i - range + 1))
  const points = new Map<string, StatPoint>(
    keys.map((key) => {
      const [y, m, d] = key.split('-').map(Number)
      const label = monthly ? `${MONTHS[m - 1]} ${String(y).slice(2)}` : `${d} ${MONTHS[m - 1]}`
      return [key, { key, label, loans: 0, visitors: 0 }]
    })
  )
  const bucket = (date: string) => points.get(monthly ? date.slice(0, 7) : date)
  for (const d of loanDates) {
    const p = bucket(d)
    if (p) p.loans++
  }
  for (const v of visits) {
    const p = bucket(v.date)
    if (p) p.visitors += v.count
  }
  return [...points.values()]
}
