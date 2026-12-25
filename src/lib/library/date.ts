/** Tanggal & jam sekolah (WIB). Server berjalan dalam UTC, sehingga jangan pakai toISOString. */
const TZ = 'Asia/Jakarta'

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())

export const nowTime = () =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date())

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
