/** Aturan wajib jadwal + cek kelayakan. Dipakai solver, edit manual, dan penentu "berhasil". */
import { blockSlots, buildDay, capacity, clash, distributeDaily, lessonProblems, overlaps, parseBlocks, resolveDay, schoolDays, toMin, toTime, type DayPlan, type Lesson, type Period } from './time'
import { DAY_NAMES, DEFAULT_MAX_JP, type Placed, type ScheduleData } from './types'

export interface Klass {
  id: number
  name: string
  level: number
}
export interface Person {
  id: number
  name: string
}
export interface Pupil {
  nis: string
  classId: number | null
}

export interface Part {
  subject: string
  teacherIds: number[]
  roomId: string
}
/** beban mengajar atau kelompok pilihan, dalam bentuk seragam */
export interface Source {
  ref: string
  label: string
  classIds: number[]
  parts: Part[]
  jp: number
  blocks: string
  allowSplit: boolean
  teacherIds: number[]
  roomIds: string[]
}

export function sources(data: ScheduleData): Source[] {
  const make = (s: Omit<Source, 'teacherIds' | 'roomIds'>): Source => ({
    ...s,
    teacherIds: [...new Set(s.parts.flatMap((p) => p.teacherIds))],
    roomIds: [...new Set(s.parts.map((p) => p.roomId).filter(Boolean))],
  })
  return [
    ...data.loads.map((l) =>
      make({ ref: l.id, label: l.subject, classIds: [l.classId], parts: [l], jp: l.jp, blocks: l.blocks, allowSplit: !!l.allowSplit })
    ),
    ...data.groups.map((g) =>
      make({ ref: g.id, label: g.name, classIds: g.classIds, parts: g.options, jp: g.jp, blocks: g.blocks, allowSplit: false })
    ),
  ]
}

/** pola blok yang dipakai; kosong = pasangan 2 JP (loose: 1 JP) */
export function blocksOf(s: Source, loose = false): number[] {
  const set = parseBlocks(s.blocks)
  if (set?.length && set.reduce((a, b) => a + b, 0) === s.jp) return set
  if (loose) return Array(s.jp).fill(1)
  return [...Array(Math.floor(s.jp / 2)).fill(2), ...(s.jp % 2 ? [1] : [])]
}

export interface DayInfo {
  plan: DayPlan
  periods: Period[]
}

export function buildContext(data: ScheduleData, classes: Klass[]) {
  // beban kelas yang sudah dihapus diabaikan
  const known = new Set(classes.map((c) => c.id))
  const list = sources(data)
    .filter((s) => data.groups.some((g) => g.id === s.ref) || s.classIds.some((id) => known.has(id)))
    .map((s) => ({ ...s, classIds: s.classIds.filter((id) => known.has(id)) }))
  const days = new Map<number, Map<number, DayInfo>>()
  const bounds = new Map<number, Map<number, { min: number; max: number }>>()
  for (const c of classes) {
    const own = new Map<number, DayInfo>()
    for (const d of schoolDays(data.settings, c.level)) {
      const plan = resolveDay(data.settings, c.level, d)
      own.set(d, { plan, periods: buildDay(plan) })
    }
    days.set(c.id, own)
    const caps = [...own.values()].map((x) => capacity(x.periods))
    const mine = list.filter((s) => s.classIds.includes(c.id))
    const total = mine.reduce((a, s) => a + s.jp, 0)
    const target = distributeDaily(total, caps)
    const level = target ? Math.max(0, ...target) : Math.max(0, ...caps)
    // isian yang sangat sedikit: satu blok saja bisa melebihi rata-rata harian
    const biggest = Math.max(0, ...mine.flatMap((s) => (s.jp ? blocksOf(s) : [])))
    const sparse = level <= biggest
    bounds.set(
      c.id,
      new Map(
        [...own.keys()].map((d, i) => {
          const max = Math.min(caps[i], Math.max(level, biggest))
          return [d, { min: sparse ? 0 : Math.max(0, Math.min(caps[i], level) - 1), max }]
        })
      )
    )
  }
  return { data, classes, list, byRef: new Map(list.map((s) => [s.ref, s])), days, bounds }
}
export type Context = ReturnType<typeof buildContext>

/** alasan seorang guru tidak bisa mengajar pada jam itu */
export function unavailable(data: ScheduleData, teacherId: number, day: number, start: number, end: number) {
  const rule = data.teachers[teacherId]?.days[day]
  if (!rule) return false
  return !!rule.off || (!!rule.from && start < toMin(rule.from)) || (!!rule.to && end > toMin(rule.to))
}

/** posisi yang sah untuk blok n JP (tanpa melihat pelajaran lain) */
export function candidates(ctx: Context, s: Source, n: number) {
  const out: { day: number; start: number; end: number }[] = []
  for (let day = 1; day <= 6; day++) {
    const perClass = s.classIds.map((id) => {
      const info = ctx.days.get(id)?.get(day)
      return info ? blockSlots(info.periods, n, s.allowSplit) : []
    })
    for (const slot of perClass[0] ?? []) {
      // kelompok lintas rombel: jamnya harus ada di semua kelas
      if (!perClass.every((l) => l.some((x) => x.start === slot.start && x.end === slot.end))) continue
      if (s.teacherIds.some((t) => unavailable(ctx.data, t, day, slot.start, slot.end))) continue
      out.push({ day, ...slot })
    }
  }
  return out
}

export const asLesson = (s: Source, p: Placed): Lesson => ({
  id: p.id,
  day: p.day,
  start: p.start,
  end: p.end,
  classIds: s.classIds,
  teacherIds: s.teacherIds,
  roomIds: s.roomIds,
})

export interface Report {
  /** alasan per blok (sel merah) */
  byId: Record<string, string[]>
  /** pelanggaran per kelas/guru */
  general: string[]
  missing: { ref: string; jp: number }[]
  /** catatan yang tidak membuat jadwal dianggap salah */
  notes: string[]
  ok: boolean
}

/** Periksa jadwal terhadap seluruh aturan wajib */
export function validate(ctx: Context, placed: Placed[], teachers: Person[]): Report {
  const byId: Record<string, string[]> = {}
  const general: string[] = []
  const notes: string[] = []
  const flag = (id: string, why: string) => {
    const list = (byId[id] ??= [])
    if (!list.includes(why)) list.push(why)
  }
  const teacherName = (id: number) => teachers.find((t) => t.id === id)?.name ?? 'Guru'
  const className = (id: number) => ctx.classes.find((c) => c.id === id)?.name ?? '?'
  const live = placed.flatMap((p) => {
    const s = ctx.byRef.get(p.ref)
    return s ? [{ p, s, lesson: asLesson(s, p) }] : []
  })

  for (const { p, s } of live) {
    for (const classId of s.classIds) {
      const info = ctx.days.get(classId)?.get(p.day)
      if (!info) {
        flag(p.id, `${DAY_NAMES[p.day]} bukan hari sekolah`)
        continue
      }
      for (const why of lessonProblems(p, info.periods, info.plan)) {
        if (why === 'istirahat' && s.allowSplit) continue
        flag(p.id, why === 'jam pulang' ? 'melewati jam pulang' : `menabrak ${why}`)
      }
      const jp = info.periods.filter((x) => x.type === 'jp')
      const inside = jp.filter((x) => overlaps(x, p))
      if (inside.length !== p.n || inside[0]?.start !== p.start || inside.at(-1)?.end !== p.end) {
        flag(p.id, 'tidak pas dengan susunan jam')
      }
    }
    for (const t of s.teacherIds) {
      if (unavailable(ctx.data, t, p.day, p.start, p.end)) flag(p.id, `${teacherName(t)} tidak tersedia`)
    }
  }

  live.forEach((a, i) => {
    for (const b of live.slice(i + 1)) {
      for (const kind of clash(a.lesson, b.lesson)) {
        const at = `${toTime(Math.max(a.p.start, b.p.start))}`
        const why = (other: string) => `${kind} bentrok dengan ${other} (${at})`
        flag(a.p.id, why(b.s.label))
        flag(b.p.id, why(a.s.label))
      }
    }
  })

  const missing: Report['missing'] = []
  for (const s of ctx.list) {
    const have = live.filter((x) => x.s.ref === s.ref).reduce((a, x) => a + x.p.n, 0)
    const where = s.classIds.map(className).join(', ')
    if (have < s.jp) missing.push({ ref: s.ref, jp: s.jp - have })
    if (have > s.jp) general.push(`${where} – ${s.label}: ${have} JP, seharusnya ${s.jp}`)
  }
  for (const c of ctx.classes) {
    // pemerataan baru dinilai bila semua JP kelas sudah terpasang
    if (missing.some((m) => ctx.byRef.get(m.ref)!.classIds.includes(c.id))) continue
    for (const [day, b] of ctx.bounds.get(c.id)!) {
      const load = live.filter((x) => x.p.day === day && x.s.classIds.includes(c.id)).reduce((a, x) => a + x.p.n, 0)
      if (load < b.min || load > b.max) {
        notes.push(`${c.name}: ${DAY_NAMES[day]} ${load} JP, agar merata idealnya ${b.min === b.max ? b.max : `${b.min}–${b.max}`} JP`)
      }
    }
  }
  for (const t of teachers) {
    const total = ctx.list.filter((s) => s.teacherIds.includes(t.id)).reduce((a, s) => a + s.jp, 0)
    const max = ctx.data.teachers[t.id]?.maxJp ?? DEFAULT_MAX_JP
    if (total > max) general.push(`${t.name}: beban ${total} JP melebihi maksimal ${max} JP`)
  }
  const ok = !Object.keys(byId).length && !general.length && !missing.length && live.length > 0
  return { byId, general, missing, notes, ok }
}

/** Cek kelayakan sebelum membuat jadwal; daftar kosong = layak dicoba */
export function feasibility(ctx: Context, teachers: Person[], pupils: Pupil[] = []) {
  const issues: string[] = []
  const rooms = new Map(ctx.data.rooms.map((r) => [r.id, r.name]))
  const className = (id: number) => ctx.classes.find((c) => c.id === id)?.name ?? '?'

  for (const c of ctx.classes) {
    const mine = ctx.list.filter((s) => s.classIds.includes(c.id))
    const total = mine.reduce((a, s) => a + s.jp, 0)
    const cap = [...ctx.days.get(c.id)!.values()].reduce((a, d) => a + capacity(d.periods), 0)
    if (!mine.length) issues.push(`Kelas ${c.name}: belum ada mata pelajaran`)
    if (total > cap) issues.push(`Kelas ${c.name}: ${total} JP melebihi kapasitas ${cap} JP per minggu`)
    const names = ctx.data.loads.filter((l) => l.classId === c.id).map((l) => l.subject.trim().toLowerCase())
    if (new Set(names).size !== names.length) issues.push(`Kelas ${c.name}: ada mata pelajaran tercatat dua kali`)
  }

  for (const s of ctx.list) {
    const at = `${s.classIds.map(className).join(', ') || '(tanpa kelas)'} – ${s.label || '(tanpa nama)'}`
    if (!s.label.trim()) issues.push(`${at}: nama kosong`)
    if (!s.classIds.length) issues.push(`${at}: kelas belum dipilih`)
    if (s.jp < 1) issues.push(`${at}: JP per minggu belum diisi`)
    if (!s.parts.length) issues.push(`${at}: belum ada pilihan mapel`)
    if (s.parts.some((p) => !p.teacherIds.length)) issues.push(`${at}: guru belum dipilih`)
    if (s.teacherIds.some((id) => !teachers.some((t) => t.id === id))) issues.push(`${at}: guru sudah dihapus`)
    if (s.parts.some((p) => p.roomId && !rooms.has(p.roomId))) issues.push(`${at}: ruangan sudah dihapus`)
    const own = s.parts.flatMap((p) => p.teacherIds)
    if (s.parts.length > 1 && new Set(own).size !== own.length) issues.push(`${at}: satu guru di dua pilihan paralel`)
    const used = s.parts.map((p) => p.roomId).filter(Boolean)
    if (new Set(used).size !== used.length) issues.push(`${at}: satu ruangan di dua pilihan paralel`)
    const blocks = parseBlocks(s.blocks)
    if (!blocks) issues.push(`${at}: pola blok "${s.blocks}" tidak sah`)
    else if (blocks.length && blocks.reduce((a, b) => a + b, 0) !== s.jp) issues.push(`${at}: pola blok ${s.blocks} tidak berjumlah ${s.jp} JP`)
    else if (s.jp > 0 && s.classIds.length) {
      for (const n of new Set(blocksOf(s))) {
        if (!candidates(ctx, s, n).length) {
          issues.push(`${at}: blok ${n} JP tidak punya tempat (cek istirahat, jam pulang, dan kesediaan guru)`)
        }
      }
    }
  }

  // guru & ruangan: kebutuhan menit dibanding waktu yang tersedia
  const slotMinutes = (classIds: number[], free: (day: number, p: Period) => boolean) => {
    let jp = 0
    for (let day = 1; day <= 6; day++) {
      const periods = classIds.flatMap((id) => ctx.days.get(id)?.get(day)?.periods ?? []).filter((p) => p.type === 'jp' && free(day, p))
      let until = 0
      for (const p of periods.sort((a, b) => a.end - b.end)) {
        if (p.start >= until) {
          jp++
          until = p.end
        }
      }
    }
    return jp
  }
  for (const t of teachers) {
    const mine = ctx.list.filter((s) => s.teacherIds.includes(t.id))
    if (!mine.length) continue
    const total = mine.reduce((a, s) => a + s.jp, 0)
    const max = ctx.data.teachers[t.id]?.maxJp ?? DEFAULT_MAX_JP
    if (total > max) issues.push(`${t.name}: beban ${total} JP melebihi maksimal ${max} JP`)
    const free = slotMinutes([...new Set(mine.flatMap((s) => s.classIds))], (day, p) => !unavailable(ctx.data, t.id, day, p.start, p.end))
    if (total > free) issues.push(`${t.name}: harus mengajar ${total} JP, tetapi jam yang tersedia hanya ${free} JP`)
  }
  for (const [id, name] of rooms) {
    const mine = ctx.list.filter((s) => s.roomIds.includes(id))
    const total = mine.reduce((a, s) => a + s.jp, 0)
    const free = slotMinutes([...new Set(mine.flatMap((s) => s.classIds))], () => true)
    if (total > free) issues.push(`Ruangan ${name}: dibutuhkan ${total} JP, hanya tersedia ${free} JP`)
  }

  for (const g of ctx.data.groups) {
    const seen = new Map<string, string>()
    for (const o of g.options) {
      for (const nis of o.nis) {
        const prev = seen.get(nis)
        if (prev) issues.push(`${g.name}: siswa NIS ${nis} ada di ${prev} dan ${o.subject} (jamnya bersamaan)`)
        seen.set(nis, o.subject)
        const pupil = pupils.find((p) => p.nis === nis)
        if (pupils.length && (!pupil || !g.classIds.includes(pupil.classId ?? -1))) {
          issues.push(`${g.name}: NIS ${nis} bukan siswa kelas peserta`)
        }
      }
    }
  }
  return issues
}

/** ukuran blok yang belum terpasang untuk satu sumber */
export function remainingBlocks(s: Source, placed: Placed[]) {
  const blocks = blocksOf(s)
  let spare = 0
  for (const p of placed.filter((x) => x.ref === s.ref)) {
    const i = blocks.indexOf(p.n)
    if (i >= 0) blocks.splice(i, 1)
    else spare += p.n
  }
  while (spare > 0 && blocks.length) {
    const take = Math.min(spare, blocks[0])
    spare -= take
    blocks[0] -= take
    if (!blocks[0]) blocks.shift()
  }
  return blocks
}

export function teacherTotalsOf(data: ScheduleData) {
  const totals = new Map<number, number>()
  for (const s of sources(data)) for (const t of s.teacherIds) totals.set(t, (totals.get(t) ?? 0) + s.jp)
  return totals
}
