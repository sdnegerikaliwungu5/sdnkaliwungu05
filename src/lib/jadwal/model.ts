/** Jadwal Pelajaran — bentuk data & hitungan waktu. Hari: 1 = Senin … 6 = Sabtu */
import { z } from 'zod'

export const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const
/** id semu untuk jam kokurikuler */
export const KOKU = 0
const MAX_SLOTS = 14

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
export const toTime = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

const id = z.string().min(1).max(80)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const num = z.number().int()
const day = num.min(1).max(6)

export const configSchema = z.object({
  days: z.union([z.literal(5), z.literal(6)]),
  jpMinutes: num.min(20).max(90),
  start: time,
  breaks: z.array(z.object({ afterJp: num.min(1).max(12), minutes: num.min(5).max(90) })).max(4),
  koku: z.boolean(),
  /** 0 / kosong = kokurikuler disebar; 1–6 = disatukan di hari itu */
  kokuDay: num.min(0).max(6).optional(),
  /** JP seminggu per "idMapel:tingkat" */
  jp: z.record(z.string(), num.min(0).max(20)),
  /** guru mapel; selain ini dipegang wali kelas */
  guru: z.array(z.object({ id, teacherId: num, subjectId: num, classIds: z.array(num).max(60) })).max(200),
  teacherRules: z.record(
    z.string(),
    z.object({
      maxJp: num.min(1).max(80).optional(),
      days: z.record(z.string(), z.object({ off: z.boolean().optional(), from: time.optional(), to: time.optional() })).optional(),
    })
  ),
  rooms: z.array(z.object({ id, name: z.string().max(60), subjectIds: z.array(num).max(60) })).max(30),
  early: z.array(num).max(60),
  onDays: z.record(z.string(), z.array(day).max(6)),
  maxEnd: z.record(z.string(), time),
  habits: z.array(z.object({ id, name: z.string().max(40), minutes: num.min(5).max(120), days: z.array(day).max(6) })).max(10),
  onceADay: z.boolean(),
})
export type Config = z.infer<typeof configSchema>

const placedSchema = z.object({ id, classId: num, subjectId: num, day, jp: num.min(1).max(MAX_SLOTS), n: num.min(1).max(MAX_SLOTS) })
export type Placed = z.infer<typeof placedSchema>

export const docSchema = z.object({ config: configSchema, placed: z.array(placedSchema).max(3000), sig: z.string().max(100_000) })
export type Doc = z.infer<typeof docSchema>

export const defaultConfig = (): Config => ({
  days: 6,
  jpMinutes: 35,
  start: '07:00',
  breaks: [{ afterJp: 3, minutes: 15 }],
  koku: false,
  jp: {},
  guru: [],
  teacherRules: {},
  rooms: [],
  early: [],
  onDays: {},
  maxEnd: {},
  habits: [],
  onceADay: true,
})

export const schoolDays = (c: Config) => Array.from({ length: c.days }, (_, i) => i + 1)

export interface Slot {
  jp: number
  start: number
  end: number
  /** bagian hari: bertambah setiap melewati istirahat */
  seg: number
}
export interface Gap {
  label: string
  start: number
  end: number
  /** ditampilkan sesudah JP ke- (0 = sebelum JP 1) */
  afterJp: number
}

/** susunan jam satu hari (sama untuk semua kelas) */
export function dayGrid(c: Config, day: number): { slots: Slot[]; gaps: Gap[] } {
  const limit = c.maxEnd[day] ? toMin(c.maxEnd[day]) : 24 * 60
  let at = toMin(c.start)
  const gaps: Gap[] = []
  for (const h of c.habits.filter((x) => x.days.includes(day))) {
    gaps.push({ label: h.name || 'Pembiasaan', start: at, end: at + h.minutes, afterJp: 0 })
    at += h.minutes
  }
  const slots: Slot[] = []
  let seg = 0
  while (slots.length < MAX_SLOTS && at + c.jpMinutes <= limit) {
    const jp = slots.length + 1
    slots.push({ jp, start: at, end: at + c.jpMinutes, seg })
    at += c.jpMinutes
    const pause = c.breaks.find((b) => b.afterJp === jp)
    if (pause && at + pause.minutes + c.jpMinutes <= limit) {
      gaps.push({ label: 'Istirahat', start: at, end: at + pause.minutes, afterJp: jp })
      at += pause.minutes
      seg++
    }
  }
  return { slots, gaps }
}

export interface Klass {
  id: number
  name: string
  level: number
  homeroomId: number | null
}
export interface Subject {
  id: number
  name: string
}
/** kebutuhan satu mapel di satu kelas */
export interface Lesson {
  classId: number
  subjectId: number
  jp: number
  teacherId: number | null
  roomId: string
}

/** classSubjects: id mapel tiap kelas, sudah berurutan */
export function buildLessons(c: Config, classes: Klass[], classSubjects: Record<number, number[]>): Lesson[] {
  return classes.flatMap((room) => {
    let koku = 0
    const out: Lesson[] = []
    for (const subjectId of classSubjects[room.id] ?? []) {
      let jp = c.jp[`${subjectId}:${room.level}`] ?? 0
      if (!jp) continue
      // mapel yang hanya 1 JP tidak dipotong agar tidak hilang dari jadwal
      if (c.koku && jp >= 2) {
        jp--
        koku++
      }
      const special = c.guru.find((g) => g.subjectId === subjectId && g.classIds.includes(room.id))
      out.push({
        classId: room.id,
        subjectId,
        jp,
        teacherId: special?.teacherId || room.homeroomId,
        roomId: c.rooms.find((r) => r.subjectIds.includes(subjectId))?.id ?? '',
      })
    }
    if (koku) out.push({ classId: room.id, subjectId: KOKU, jp: koku, teacherId: room.homeroomId, roomId: '' })
    return out
  })
}

/** sidik jari data; bila berubah, jadwal yang sudah jadi perlu dibuat ulang */
export function signature(c: Config, lessons: Lesson[]) {
  const times = [c.days, c.jpMinutes, c.start, c.breaks, c.maxEnd, c.habits.map((h) => [h.minutes, h.days]), c.teacherRules]
  const need = lessons.map((l) => `${l.classId}.${l.subjectId}.${l.jp}.${l.teacherId ?? 0}.${l.roomId}`).sort()
  return JSON.stringify(c.koku && c.kokuDay ? [times, need, c.kokuDay] : [times, need])
}

export function teacherFree(c: Config, teacherId: number, day: number, start: number, end: number) {
  const rule = c.teacherRules[teacherId]?.days?.[day]
  if (!rule) return true
  return !rule.off && !(rule.from && start < toMin(rule.from)) && !(rule.to && end > toMin(rule.to))
}

/** warna unik per mapel (sudut emas), tetap walau urutannya digeser */
export function subjectColor(subjectId: number, allIds: number[]) {
  if (subjectId === KOKU) return { background: 'hsl(215 20% 90%)', borderColor: 'hsl(215 20% 65%)', color: 'hsl(215 30% 22%)' }
  const i = [...allIds].sort((a, b) => a - b).indexOf(subjectId)
  const hue = Math.round((Math.max(0, i) * 137.508 + 12) % 360)
  return { background: `hsl(${hue} 80% 90%)`, borderColor: `hsl(${hue} 60% 62%)`, color: `hsl(${hue} 70% 20%)` }
}
