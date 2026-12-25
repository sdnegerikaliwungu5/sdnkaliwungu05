/** Tampilan per kelas/guru/ruangan dan susunan tabel untuk ekspor */
import type { Context, Source } from '@/lib/jadwal/engine'
import { toTime } from '@/lib/jadwal/time'
import { DAY_NAMES, type Placed, type ScheduleData, type ScheduleDoc } from '@/lib/jadwal/types'
import type { Info } from './shared'

export type ViewType = 'class' | 'teacher' | 'room'

export function viewOptions(type: ViewType, doc: ScheduleDoc, info: Info) {
  const list = type === 'class' ? info.classes : type === 'teacher' ? info.teachers : doc.data.rooms
  return list.map((x) => ({ id: String(x.id), name: x.name }))
}

export function lessonsFor(ctx: Context, placed: Placed[], type: ViewType, id: string) {
  return placed.flatMap((p) => {
    const s = ctx.byRef.get(p.ref)
    if (!s) return []
    const ids: (string | number)[] = type === 'class' ? s.classIds : type === 'teacher' ? s.teacherIds : s.roomIds
    return ids.map(String).includes(id) ? [{ p, s }] : []
  })
}

export function lessonText(s: Source, type: ViewType, info: Info, data: ScheduleData) {
  const teacher = (ids: number[]) => ids.map((t) => info.teachers.find((x) => x.id === t)?.name ?? '?').join(' + ')
  const room = (id: string) => data.rooms.find((r) => r.id === id)?.name
  const classes = s.classIds.map((c) => info.classes.find((x) => x.id === c)?.name ?? '?').join(', ')
  const group = s.parts.length > 1
  const title = group ? `${s.label}: ${s.parts.map((p) => p.subject).join(' / ')}` : s.parts[0]?.subject || s.label
  const people = group ? s.parts.map((p) => teacher(p.teacherIds)).join(' / ') : teacher(s.teacherIds)
  const rooms = s.roomIds.map(room).filter(Boolean).join(', ')
  const sub = [type === 'teacher' ? classes : people, type === 'room' ? classes : rooms].filter(Boolean).join(' · ')
  return { title, sub }
}

/** satu tabel (Jam × Hari) untuk tiap kelas/guru/ruangan */
export function tables(ctx: Context, doc: ScheduleDoc, info: Info, type: ViewType) {
  const days = [1, 2, 3, 4, 5, 6].filter((d) => info.classes.some((c) => ctx.days.get(c.id)?.has(d)))
  return viewOptions(type, doc, info).flatMap((option) => {
    const cells = new Map<string, string[]>()
    const add = (start: number, end: number, day: number, text: string) => {
      const key = `${toTime(start)}-${toTime(end)}`
      const row = cells.get(key) ?? days.map(() => '')
      const at = days.indexOf(day)
      if (at >= 0) row[at] = row[at] ? `${row[at]}\n${text}` : text
      cells.set(key, row)
    }
    const lessons = lessonsFor(ctx, doc.placed, type, option.id)
    if (!lessons.length) return []
    if (type === 'class') {
      for (const day of days) {
        for (const period of ctx.days.get(Number(option.id))?.get(day)?.periods ?? []) {
          if (period.type !== 'jp') add(period.start, period.end, day, period.label ?? '')
          else {
            const text = lessons
              .filter((x) => x.p.day === day && x.p.start < period.end && period.start < x.p.end)
              .map((x) => {
                const t = lessonText(x.s, type, info, doc.data)
                return `${t.title}\n${t.sub}`
              })
              .join('\n')
            add(period.start, period.end, day, text)
          }
        }
      }
    } else {
      for (const { p, s } of lessons) {
        const t = lessonText(s, type, info, doc.data)
        add(p.start, p.end, p.day, `${t.title}\n${t.sub}`)
      }
    }
    const rows = [...cells].sort(([a], [b]) => a.localeCompare(b)).map(([time, row]) => [time, ...row])
    return [{ name: option.name, head: ['Jam', ...days.map((d) => DAY_NAMES[d])], rows }]
  })
}
