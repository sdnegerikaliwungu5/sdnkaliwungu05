/** Perhitungan waktu jadwal. Semua perbandingan memakai menit, bukan nomor JP. */
import type { Break, Ceremony, Settings } from './types'

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
export const toTime = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

export interface Range {
  start: number
  end: number
}
/** bersentuhan di ujung tidak dianggap bentrok */
export const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end

export interface DayPlan {
  jp: number
  start: string
  end: string
  breaks: Break[]
  ceremony: Ceremony | null
}

export const schoolDays = (s: Settings, level: number) =>
  Array.from({ length: s.levels[level]?.schoolDays ?? s.schoolDays }, (_, i) => i + 1)

/** urutan berlaku: umum → per hari → per kelas → per kelas & hari */
export function resolveDay(s: Settings, level: number, day: number): DayPlan {
  const daily = s.days[day] ?? {}
  const lv = s.levels[level] ?? {}
  const own = lv.days?.[day] ?? {}
  const pick = <K extends 'jp' | 'start' | 'breaks'>(key: K) => own[key] ?? lv[key] ?? daily[key] ?? s.base[key]
  // batas pulang per kelas tidak boleh membuat hari pendek (mis. Jumat) jadi lebih panjang
  const classEnd = lv.end ?? s.base.end
  const end = own.end ?? (daily.end && daily.end < classEnd ? daily.end : classEnd)
  const ceremony = [own.ceremony, lv.ceremony, daily.ceremony].find((c) => c !== undefined) ?? null
  return { jp: pick('jp'), start: pick('start'), end, breaks: pick('breaks'), ceremony }
}

export interface Period extends Range {
  type: 'jp' | 'break' | 'ceremony'
  /** nomor JP (upacara yang dihitung JP ikut bernomor) */
  no?: number
  label?: string
}

/** Susun satu hari; tidak ada periode yang melewati batas pulang */
export function buildDay(plan: DayPlan): Period[] {
  const out: Period[] = []
  const limit = toMin(plan.end)
  let at = toMin(plan.start)
  let no = 0
  const push = (p: Omit<Period, 'start' | 'end'>, minutes: number) => {
    if (minutes <= 0 || at + minutes > limit) return false
    out.push({ ...p, start: at, end: at + minutes })
    at += minutes
    return true
  }
  const pause = () => {
    const b = plan.breaks.find((x) => x.afterJp === no)
    if (b) push({ type: 'break', label: 'Istirahat' }, b.minutes)
  }
  const c = plan.ceremony
  if (c && push({ type: 'ceremony', label: c.name, ...(c.countsJp ? { no: 1 } : {}) }, c.minutes) && c.countsJp) {
    no = 1
    pause()
  }
  while (plan.jp > 0 && push({ type: 'jp', no: no + 1 }, plan.jp)) {
    no++
    pause()
  }
  // istirahat di akhir hari tidak berguna
  while (out.at(-1)?.type === 'break') out.pop()
  return out
}

/** JP yang bisa diisi pelajaran (upacara tidak termasuk) */
export const capacity = (periods: Period[]) => periods.filter((p) => p.type === 'jp').length

/** kelompok JP yang berurutan tanpa terpotong istirahat/upacara */
export function segments(periods: Period[]): Period[][] {
  const out: Period[][] = [[]]
  for (const p of periods) {
    if (p.type === 'jp') out[out.length - 1].push(p)
    else out.push([])
  }
  return out.filter((s) => s.length)
}

/** semua posisi blok n JP yang tidak terpotong istirahat */
export function blockSlots(periods: Period[], n: number, allowSplit = false): Range[] {
  const groups = allowSplit ? [periods.filter((p) => p.type === 'jp')] : segments(periods)
  return groups.flatMap((g) =>
    g.slice(0, Math.max(0, g.length - n + 1)).map((p, i) => ({ start: p.start, end: g[i + n - 1].end }))
  )
}

/** apakah sebuah pelajaran menabrak istirahat/upacara atau melewati jam pulang */
export function lessonProblems(lesson: Range, periods: Period[], plan: DayPlan) {
  const problems: ('istirahat' | 'upacara' | 'jam pulang' | 'sebelum masuk')[] = []
  if (periods.some((p) => p.type === 'break' && overlaps(lesson, p))) problems.push('istirahat')
  if (periods.some((p) => p.type === 'ceremony' && overlaps(lesson, p))) problems.push('upacara')
  if (lesson.start < toMin(plan.start)) problems.push('sebelum masuk')
  if (lesson.end > toMin(plan.end)) problems.push('jam pulang')
  return problems
}

export interface Lesson extends Range {
  id: string
  day: number
  classIds: number[]
  teacherIds: number[]
  roomIds: string[]
}
export type ConflictKind = 'guru' | 'kelas' | 'ruangan'

const shares = <T,>(a: T[], b: T[]) => a.some((x) => b.includes(x))

/** jenis bentrok antara dua pelajaran (berdasarkan jam, bukan nomor JP) */
export function clash(x: Lesson, y: Lesson): ConflictKind[] {
  if (x.day !== y.day || !overlaps(x, y)) return []
  const out: ConflictKind[] = []
  if (shares(x.classIds, y.classIds)) out.push('kelas')
  if (shares(x.teacherIds, y.teacherIds)) out.push('guru')
  if (shares(x.roomIds, y.roomIds)) out.push('ruangan')
  return out
}

/**
 * Bagi JP seminggu ke hari sekolah serata mungkin: hari biasa berselisih ≤ 1 JP,
 * hari pendek terisi sebatas kapasitasnya. null bila kapasitas tidak cukup.
 */
export function distributeDaily(total: number, capacities: number[]): number[] | null {
  if (total > capacities.reduce((a, b) => a + b, 0)) return null
  const load = capacities.map(() => 0)
  for (let n = 0; n < total; n++) {
    let best = -1
    load.forEach((v, i) => {
      // seri: dahulukan hari berkapasitas terbesar
      if (v < capacities[i] && (best < 0 || v < load[best] || (v === load[best] && capacities[i] > capacities[best]))) best = i
    })
    load[best]++
  }
  return load
}

/** "2+2+1" → [2,2,1]; null bila tidak sah */
export function parseBlocks(text: string): number[] | null {
  if (!text.trim()) return []
  const parts = text.split('+').map((p) => Number(p.trim()))
  return parts.every((n) => Number.isInteger(n) && n >= 1 && n <= 10) ? parts : null
}
