/** Geser/tukar blok dengan drag n drop. Perpindahan yang membuat bentrok ditolak. */
import { dayGrid, teacherFree, type Config, type Klass, type Lesson, type Placed } from './model'

export interface MoveContext {
  config: Config
  classes: Klass[]
  lessons: Lesson[]
  teacherNames: Record<number, string>
}

const lessonOf = (ctx: MoveContext, p: Placed) => ctx.lessons.find((l) => l.classId === p.classId && l.subjectId === p.subjectId)
const hits = (a: Placed, b: Placed) => a.day === b.day && a.jp < b.jp + b.n && b.jp < a.jp + a.n

/** alasan sebuah blok tidak boleh berada di tempatnya; null = aman */
export function problemAt(ctx: MoveContext, block: Placed, all: Placed[]): string | null {
  if (block.day > ctx.config.days) return 'Itu bukan hari sekolah'
  const slots = dayGrid(ctx.config, block.day).slots.slice(block.jp - 1, block.jp - 1 + block.n)
  if (slots.length < block.n) return 'Melewati jam pulang maksimal'
  if (slots.some((s) => s.seg !== slots[0].seg)) return 'Pelajaran akan terpotong istirahat'
  const lesson = lessonOf(ctx, block)
  if (!lesson) return null
  const name = lesson.teacherId ? (ctx.teacherNames[lesson.teacherId] ?? 'Guru') : ''
  if (lesson.teacherId && !teacherFree(ctx.config, lesson.teacherId, block.day, slots[0].start, slots[slots.length - 1].end)) {
    return `${name} tidak tersedia pada jam itu`
  }
  for (const other of all) {
    if (other.id === block.id || other.classId === block.classId || !hits(block, other)) continue
    const theirs = lessonOf(ctx, other)
    const where = ctx.classes.find((c) => c.id === other.classId)?.name ?? '?'
    if (lesson.teacherId && theirs?.teacherId === lesson.teacherId) return `${name} sedang mengajar di kelas ${where} pada jam itu`
    if (lesson.roomId && theirs?.roomId === lesson.roomId) return `Ruangannya sedang dipakai kelas ${where}`
  }
  return null
}

/** pindahkan blok ke (hari, JP). Bila kena blok lain sekelas: bertukar tempat. */
export function moveBlock(ctx: MoveContext, placed: Placed[], id: string, day: number, jp: number): { placed: Placed[] } | { error: string } {
  const from = placed.find((p) => p.id === id)
  if (!from) return { error: 'Blok tidak ditemukan' }
  const to = { ...from, day, jp }
  if (from.day === day && from.jp === jp) return { placed }
  const hit = placed.filter((p) => p.id !== id && p.classId === from.classId && hits(to, p))
  const changed: Placed[] = []
  if (!hit.length) changed.push(to)
  else if (hit.length > 1) return { error: 'Tempatnya kena dua pelajaran sekaligus' }
  else {
    const other = hit[0]
    if (other.n === from.n) changed.push({ ...from, day: other.day, jp: other.jp }, { ...other, day: from.day, jp: from.jp })
    else if (from.day === other.day && (from.jp + from.n === other.jp || other.jp + other.n === from.jp)) {
      // bersebelahan tapi beda panjang: urutannya dibalik
      const first = Math.min(from.jp, other.jp)
      const [a, b] = from.jp < other.jp ? [other, from] : [from, other]
      changed.push({ ...a, jp: first }, { ...b, jp: first + a.n })
    } else return { error: `Panjangnya beda (${from.n} JP dan ${other.n} JP). Tukar dengan yang sama panjang, atau yang tepat bersebelahan.` }
  }
  const next = placed.map((p) => changed.find((c) => c.id === p.id) ?? p)
  for (const block of changed) {
    const why = problemAt(ctx, block, next)
    if (why) return { error: why }
  }
  return { placed: next }
}
