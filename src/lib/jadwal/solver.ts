/**
 * Constraint solver: tempatkan yang paling sulit dulu (pilihan tersedikit),
 * backtracking dengan mulai ulang acak, lalu perbaikan preferensi.
 */
import { asLesson, blocksOf, buildContext, candidates, validate, type Context, type Klass, type Person, type Source } from './engine'
import { clash, overlaps, type Lesson } from './time'
import type { Placed, Preferences, ScheduleData } from './types'

export interface SolveInput {
  data: ScheduleData
  classes: Klass[]
  teachers: Person[]
  /** blok terkunci yang tidak boleh dipindah */
  locked: Placed[]
  prefs: Preferences
  timeLimitMs: number
  seed?: number
}
export interface Unplaced {
  ref: string
  label: string
  classIds: number[]
  n: number
  reason: string
}
export interface SolveResult {
  success: boolean
  placed: Placed[]
  unplaced: Unplaced[]
  problems: string[]
}

interface Unit {
  id: string
  s: Source
  n: number
  slots: { day: number; start: number; end: number }[]
}
type Spot = Unit['slots'][number]

const PJOK = /pjok|jasmani|olahraga/i
const MATH = /matematika|\bmtk\b/i

function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

class Board {
  items = new Map<string, { unit: Unit; lesson: Lesson }>()
  load = new Map<string, number>()
  left = new Map<number, number>()
  /** pelajaran per hari, agar cek bentrok cepat */
  byDay: Lesson[][] = [[], [], [], [], [], [], []]

  constructor(private ctx: Context, units: Unit[]) {
    for (const u of units) for (const c of u.s.classIds) this.left.set(c, (this.left.get(c) ?? 0) + u.n)
  }
  get(classId: number, day: number) {
    return this.load.get(`${classId}:${day}`) ?? 0
  }
  private shift(u: Unit, day: number, sign: 1 | -1) {
    for (const c of u.s.classIds) {
      this.load.set(`${c}:${day}`, this.get(c, day) + sign * u.n)
      this.left.set(c, (this.left.get(c) ?? 0) - sign * u.n)
    }
  }
  add(u: Unit, spot: Spot) {
    const lesson = asLesson(u.s, { id: u.id, ref: u.s.ref, n: u.n, ...spot })
    this.items.set(u.id, { unit: u, lesson })
    this.byDay[lesson.day].push(lesson)
    this.shift(u, spot.day, 1)
  }
  remove(u: Unit) {
    const item = this.items.get(u.id)!
    this.items.delete(u.id)
    const list = this.byDay[item.lesson.day]
    list.splice(list.indexOf(item.lesson), 1)
    this.shift(u, item.lesson.day, -1)
  }
  /** alasan posisi ditolak; null = boleh */
  blocked(u: Unit, spot: Spot): 'kelas' | 'guru' | 'ruangan' | 'pemerataan' | null {
    for (const c of u.s.classIds) {
      const b = this.ctx.bounds.get(c)?.get(spot.day)
      if (!b || this.get(c, spot.day) + u.n > b.max) return 'pemerataan'
    }
    const probe = asLesson(u.s, { id: u.id, ref: u.s.ref, n: u.n, ...spot })
    for (const lesson of this.byDay[spot.day]) {
      const kinds = clash(probe, lesson)
      if (kinds.length) return kinds[0]
    }
    return null
  }
  /** sisa JP masih cukup untuk mengisi semua hari sampai batas minimal */
  canBalance() {
    for (const [c, bounds] of this.ctx.bounds) {
      let need = 0
      for (const [day, b] of bounds) need += Math.max(0, b.min - this.get(c, day))
      if (need > (this.left.get(c) ?? 0)) return false
    }
    return true
  }
}

/** biaya preferensi satu posisi terhadap isi papan (makin kecil makin baik) */
function cost(ctx: Context, prefs: Preferences, board: Board, u: Unit, spot: Spot) {
  let score = 0
  const others = [...board.items.values()].filter((x) => x.unit.id !== u.id && x.lesson.day === spot.day)
  const subjects = u.s.parts.map((p) => p.subject).join(' ')
  const periods = ctx.days.get(u.s.classIds[0])!.get(spot.day)!.periods.filter((p) => p.type === 'jp')
  if (prefs.pjokPagi && PJOK.test(subjects)) score += periods.filter((p) => p.end <= spot.start).length * 4
  if (prefs.mtkBukanAkhir && MATH.test(subjects) && periods.length && overlaps(spot, periods.at(-1)!)) score += 8
  if (prefs.mapelTidakMenumpuk) score += others.filter((x) => x.unit.s.ref === u.s.ref).length * 20
  if (prefs.jamKosongGuru) {
    for (const t of u.s.teacherIds) {
      const mine = others.filter((x) => x.unit.s.teacherIds.includes(t)).map((x) => x.lesson)
      if (!mine.length) continue
      // jarak ke pelajaran terdekat guru itu, dalam satuan ±1 JP
      const gap = Math.min(...mine.map((m) => Math.max(0, m.start - spot.end, spot.start - m.end)))
      score += gap / 35
    }
  }
  return score
}

function makeUnits(ctx: Context, locked: Placed[], loose: boolean): Unit[] {
  return ctx.list.flatMap((s) => {
    const fixed = locked.filter((p) => p.ref === s.ref)
    let blocks = blocksOf(s, loose)
    // kurangi blok yang sudah dipasang terkunci
    for (const p of fixed) {
      const i = blocks.indexOf(p.n)
      if (i >= 0) blocks.splice(i, 1)
      else {
        let rest = p.n
        blocks = blocks.flatMap((n) => {
          const take = Math.min(n, rest)
          rest -= take
          return n - take ? [n - take] : []
        })
      }
    }
    return blocks.map((n, i) => ({ id: `${s.ref}#${n}#${i}`, s, n, slots: candidates(ctx, s, n) }))
  })
}

export function solve(input: SolveInput, now: () => number = Date.now): SolveResult {
  const ctx = buildContext(input.data, input.classes)
  const started = now()
  const deadline = started + input.timeLimitMs
  const rng = random(input.seed ?? 1)
  const locked = input.locked.filter((p) => ctx.byRef.has(p.ref)).map((p) => ({ ...p, locked: true }))

  const fixedUnits: Unit[] = locked.map((p) => ({ id: p.id, s: ctx.byRef.get(p.ref)!, n: p.n, slots: [p] }))
  let best: { jp: number; spots: { unit: Unit; spot: Spot }[] } = { jp: -1, spots: [] }
  let solved: Board | null = null
  let units: Unit[] = []

  for (let attempt = 0; !solved && (attempt === 0 || now() < deadline); attempt++) {
    // setelah beberapa kali gagal, blok otomatis dipecah agar lebih luwes
    const loose = attempt > 0 && (attempt % 3 === 2 || now() - started > input.timeLimitMs * 0.6)
    units = makeUnits(ctx, locked, loose)
    const board = new Board(ctx, [...fixedUnits, ...units])
    for (const u of fixedUnits) board.add(u, u.slots[0])
    const todo = new Set(units.filter((u) => u.slots.length))
    let nodes = 0

    const search = (): boolean => {
      let jp = 0
      for (const x of board.items.values()) jp += x.unit.n
      if (jp > best.jp) {
        best = { jp, spots: [...board.items.values()].map((x) => ({ unit: x.unit, spot: x.lesson })) }
      }
      if (!todo.size) return board.canBalance()
      if (++nodes > 4000 || (now() > deadline)) return false
      let pick: Unit | null = null
      let options: Spot[] = []
      for (const u of todo) {
        const open: Spot[] = []
        for (const s of u.slots) {
          if (!board.blocked(u, s)) open.push(s)
          // sudah pasti lebih longgar daripada pilihan sementara
          if (pick && open.length > options.length) break
        }
        const harder = !pick || open.length < options.length || (open.length === options.length && u.n > pick.n)
        if (harder) {
          pick = u
          options = open
        }
        if (!open.length) break
      }
      const unit = pick!
      const ranked = options
        .map((spot) => {
          // utamakan hari yang masih paling kosong agar merata
          const fill = unit.s.classIds.reduce((a, c) => a + board.get(c, spot.day), 0)
          return { spot, key: fill * 6 + cost(ctx, input.prefs, board, unit, spot) + rng() * (attempt ? 12 : 3) }
        })
        .sort((a, b) => a.key - b.key)
        .slice(0, 6)
      todo.delete(unit)
      for (const { spot } of ranked) {
        board.add(unit, spot)
        if (board.canBalance() && search()) return true
        board.remove(unit)
        if (nodes > 4000) break
      }
      todo.add(unit)
      return false
    }

    if (units.every((u) => u.slots.length) && search()) solved = board
    else if (units.some((u) => !u.slots.length)) {
      // ada yang mustahil: cukup cari isian sebanyak mungkin
      search()
      break
    }
  }

  let board = solved
  if (!board) {
    board = new Board(ctx, [...fixedUnits, ...units])
    for (const { unit, spot } of best.spots) board.add(unit, spot)
    // isi sisa yang masih bisa tanpa melanggar aturan
    for (const u of [...units].sort((a, b) => b.n - a.n)) {
      if (board.items.has(u.id)) continue
      const spot = u.slots.find((s) => !board!.blocked(u, s))
      if (spot) board.add(u, spot)
    }
  }

  // perbaikan preferensi: pindahkan blok ke posisi yang lebih baik (tetap sah)
  const movable = units.filter((u) => board.items.has(u.id))
  const soft = Math.min(now() + 2000, deadline + 500)
  for (let round = 0; round < 20 && now() < soft; round++) {
    let changed = false
    for (const u of movable) {
      const current = board.items.get(u.id)!.lesson
      const before = cost(ctx, input.prefs, board, u, current)
      if (before <= 0) continue
      board.remove(u)
      let target: Spot = current
      let score = before
      for (const spot of u.slots) {
        if (board.blocked(u, spot)) continue
        board.add(u, spot)
        const fine = !solved || board.canBalance()
        board.remove(u)
        const next = cost(ctx, input.prefs, board, u, spot)
        if (fine && next < score - 0.01) {
          target = spot
          score = next
          changed = true
        }
      }
      board.add(u, target)
    }
    if (!changed) break
  }

  const placed: Placed[] = [
    ...locked,
    ...units.flatMap((u) => {
      const item = board.items.get(u.id)
      if (!item) return []
      const { day, start, end } = item.lesson
      return [{ id: u.id, ref: u.s.ref, n: u.n, day, start, end }]
    }),
  ]
  const unplaced = units
    .filter((u) => !board.items.has(u.id))
    .map((u) => ({ ref: u.s.ref, label: u.s.label, classIds: u.s.classIds, n: u.n, reason: explain(board, u) }))
  const report = validate(ctx, placed, input.teachers)
  const problems = [
    ...report.general,
    ...Object.entries(report.byId).map(([id, why]) => `${ctx.byRef.get(placed.find((p) => p.id === id)!.ref)?.label}: ${why.join(', ')}`),
  ]
  return { success: report.ok && !unplaced.length, placed, unplaced, problems }
}

function explain(board: Board, u: Unit) {
  if (!u.slots.length) return 'tidak ada jam yang cocok (cek istirahat, jam pulang, atau kesediaan guru)'
  const tally = new Map<string, number>()
  for (const spot of u.slots) {
    const why = board.blocked(u, spot) ?? 'pemerataan'
    tally.set(why, (tally.get(why) ?? 0) + 1)
  }
  const text: Record<string, string> = {
    kelas: 'kelas sudah terisi',
    guru: 'guru sedang mengajar',
    ruangan: 'ruangan terpakai',
    pemerataan: 'melebihi batas JP harian',
  }
  return `dari ${u.slots.length} kemungkinan: ` + [...tally].map(([k, v]) => `${text[k]} (${v})`).join(', ')
}
