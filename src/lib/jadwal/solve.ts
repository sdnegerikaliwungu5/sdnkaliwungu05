/**
 * Penyusun jadwal: guru & ruangan tidak pernah bentrok, jam pulang antarhari
 * diusahakan sama, tiap pertemuan 2–3 JP, dan tidak ada 1 JP sendirian setelah
 * istirahat. Mapel yang jatahnya memang 1 JP ditempel sesudah pelajaran lain.
 */
import { DAY_NAMES, KOKU, dayGrid, schoolDays, teacherFree, toMin, type Config, type Klass, type Lesson, type Placed, type Slot } from './model'

export interface SolveInput {
  config: Config
  classes: Klass[]
  lessons: Lesson[]
  subjectNames: Record<number, string>
  teacherNames: Record<number, string>
  seed?: number
  timeLimitMs?: number
}
export type SolveResult = { placed: Placed[]; notes: string[] } | { problems: string[] }

export const segmentsOf = (slots: Slot[]) =>
  slots.reduce<Slot[][]>((out, s) => {
    ;(out[s.seg] ??= []).push(s)
    return out
  }, [])

/** jumlah JP yang boleh diisi pada satu hari tanpa menyisakan potongan 1 JP */
export function allowedLoads(segments: number[]): number[] {
  const out = [0]
  let before = 0
  for (const len of segments) {
    for (let k = 2; k <= len; k++) out.push(before + k)
    if (len < 2 && before > 0) break
    before += len
  }
  return [...new Set(out)]
}

/** paling sedikit & paling banyak blok 3 JP dalam n JP; sisanya blok 2 JP */
export function threes(n: number): [number, number] {
  const min = n % 2
  let max = Math.floor(n / 3)
  if ((max - min) % 2) max--
  return [min, Math.max(min, max)]
}

/** paling sedikit & banyak blok ganjil (3 atau 1) di satu bagian hari; ones = ada mapel 1 JP di kelas itu */
export function oddRange(n: number, ones: boolean): [number, number] {
  return ones ? [n % 2, n] : threes(n)
}

/**
 * Paling banyak blok 3 JP yang muat di bagian-bagian hari. Mapel 1 JP menambah satu
 * blok 3 JP pada bagian berpanjang 4 atau 7 (3 + 1, 3 + 3 + 1).
 */
export function maxThrees(pieces: number[], ones: number) {
  const base = pieces.reduce((a, n) => a + threes(n)[1], 0)
  return base + Math.min(ones, pieces.filter((n) => n >= 4 && n % 3 === 1).length)
}

/** blok ganjil yang dimiliki mapel-mapel sebuah kelas */
const supplyOf = (mine: Lesson[]) =>
  mine.reduce<[number, number]>(
    (a, l) => {
      const [min, max] = l.jp === 1 ? [1, 1] : threes(l.jp)
      return [a[0] + min, a[1] + max]
    },
    [0, 0]
  )

/** semua pembagian JP seminggu ke hari, jam pulang paling rata di urutan pertama */
export function dayPlans(total: number, days: Slot[][], supply: [number, number] = [0, 99], ones = 0) {
  const cap = Math.ceil(total / Math.max(1, days.length)) + 3
  const options = days.map((slots) => {
    const lens = segmentsOf(slots).map((s) => s.length)
    return allowedLoads(lens)
      .filter((n) => n <= cap)
      .map((n) => {
        let left = n
        const pieces: number[] = []
        for (const len of lens) {
          const size = Math.min(left, len)
          left -= size
          if (size) pieces.push(size)
        }
        return { n, pieces, end: n ? slots[n - 1].end : (slots[0]?.start ?? 0) }
      })
  })
  const rest = options.map((_, i) => options.slice(i).reduce((a, o) => a + Math.max(...o.map((x) => x.n)), 0))
  const found: { loads: number[]; spread: number; score: number }[] = []
  const pick: { n: number; pieces: number[]; end: number }[] = []
  const walk = (i: number, left: number) => {
    if (i === options.length) {
      if (left) return
      const pieces = pick.flatMap((x) => x.pieces)
      // bagian berpanjang ganjil butuh blok ganjil; blok 3 JP wajib tiap mapel juga harus muat
      const odd = pieces.filter((n) => n % 2).length
      if (odd > supply[1] || maxThrees(pieces, ones) < supply[0] - ones) return
      const ends = pick.map((x) => x.end)
      const mean = ends.reduce((a, b) => a + b, 0) / ends.length
      const spread = Math.max(...ends) - Math.min(...ends)
      found.push({ loads: pick.map((x) => x.n), spread, score: spread * 1e6 + ends.reduce((a, e) => a + (e - mean) ** 2, 0) })
      return
    }
    if (left > rest[i]) return
    for (const x of options[i]) {
      if (x.n > left) continue
      pick.push(x)
      walk(i + 1, left - x.n)
      pick.pop()
    }
  }
  walk(0, total)
  return found.sort((a, b) => a.score - b.score)
}

/** jumlah blok 3 JP per mapel yang cocok dengan panjang bagian-bagian hari */
function splitThrees(mine: Lesson[], pieces: number[], rng: () => number) {
  const ones = mine.filter((l) => l.jp === 1).length
  // tiap bagian hari berpanjang ganjil butuh satu blok ganjil (3 JP atau 1 JP)
  const low = Math.max(0, pieces.reduce((a, n) => a + (n % 2), 0) - ones)
  const high = Math.min(
    maxThrees(pieces, ones),
    mine.reduce((a, l) => a + (l.jp < 2 ? 0 : threes(l.jp)[1]), 0)
  )
  if (high < low) return null
  for (let tries = 0; tries < 20; tries++) {
    const out = new Map<number, number>()
    let total = 0
    for (const l of mine) {
      const min = l.jp < 2 ? 0 : threes(l.jp)[0]
      out.set(l.subjectId, min)
      total += min
    }
    const target = low + Math.floor(rng() * (high - low + 1))
    for (;;) {
      const open = mine.filter((l) => l.jp >= 2 && out.get(l.subjectId)! + 2 <= threes(l.jp)[1])
      if (total >= target || !open.length) break
      const l = open[Math.floor(rng() * open.length)]
      out.set(l.subjectId, out.get(l.subjectId)! + 2)
      total += 2
    }
    if (total >= low && total <= high) return out
  }
  return null
}

const keysOf = (l: Lesson) => [...(l.teacherId ? [`g${l.teacherId}`] : []), ...(l.roomId ? [`r${l.roomId}`] : [])]

export function solve(input: SolveInput): SolveResult {
  const { config, classes, lessons, subjectNames, teacherNames } = input
  const days = schoolDays(config).map((day) => ({ day, slots: dayGrid(config, day).slots }))
  const nameOf = (id: number) => (id === KOKU ? 'Kokurikuler' : (subjectNames[id] ?? 'Mapel'))
  const problems: string[] = []

  // guru: beban maksimal & jam yang tersedia
  for (const teacherId of new Set(lessons.flatMap((l) => (l.teacherId ? [l.teacherId] : [])))) {
    const load = lessons.filter((l) => l.teacherId === teacherId).reduce((a, l) => a + l.jp, 0)
    const max = config.teacherRules[teacherId]?.maxJp
    const free = days.reduce((a, d) => a + d.slots.filter((s) => teacherFree(config, teacherId, d.day, s.start, s.end)).length, 0)
    const name = teacherNames[teacherId] ?? 'Guru'
    if (max && load > max) problems.push(`${name}: mengajar ${load} JP, melebihi beban maksimal ${max} JP.`)
    if (load > free) problems.push(`${name}: harus mengajar ${load} JP, padahal jam yang tersedia hanya ${free} JP seminggu.`)
  }

  const plans = classes.flatMap((c) => {
    const mine = lessons.filter((l) => l.classId === c.id)
    if (!mine.length) return []
    const total = mine.reduce((a, l) => a + l.jp, 0)
    const options = dayPlans(total, days.map((d) => d.slots), supplyOf(mine), mine.filter((l) => l.jp === 1).length)
    if (!options.length) {
      const max = days.reduce((a, d) => a + Math.max(...allowedLoads(segmentsOf(d.slots).map((s) => s.length))), 0)
      problems.push(
        total > max
          ? `Kelas ${c.name}: ${total} JP tidak muat (paling banyak ${max} JP). Longgarkan jam pulang maksimal atau kurangi JP.`
          : `Kelas ${c.name}: letak istirahat tidak cocok dengan jumlah JP, pasti ada 1 JP yang nyempil. Pindahkan istirahat (setelah JP ke-3 atau ke-4).`
      )
      return []
    }
    return [{ c, mine, options }]
  })
  if (problems.length) return { problems }
  if (!plans.length) return { problems: ['Isi dulu jumlah JP mata pelajaran.'] }

  // mapel yang gurunya/ruangannya dipakai kelas lain lebih sulit → dahulukan
  const shared = new Set(
    lessons.filter((l) => lessons.some((o) => o.classId !== l.classId && keysOf(o).some((k) => keysOf(l).includes(k))))
  )
  let state = input.seed || 1
  const rng = () => ((state = (state * 48271) % 2147483647) / 2147483647)
  const deadline = Date.now() + (input.timeLimitMs ?? 8000)
  let stuck = ''

  for (let attempt = 0; attempt === 0 || Date.now() < deadline; attempt++) {
    // setelah banyak gagal, aturan lunak dilonggarkan bertahap
    const repeat = !config.onceADay || attempt >= 60
    const strictDays = attempt < 80
    const slack = attempt < 40 ? 0 : attempt < 120 ? config.jpMinutes : config.jpMinutes * 3

    const spotsAll = plans.map(({ options }) => {
      const fit = options.filter((o) => o.spread <= options[0].spread + slack)
      const loads = fit[attempt ? Math.floor(rng() * fit.length) : 0].loads
      return days.flatMap(({ day, slots }, i) => {
        let left = loads[i]
        return segmentsOf(slots).flatMap((seg, part) => {
          const take = seg.slice(0, left)
          left -= take.length
          return take.length ? [{ day, seg: take, part }] : []
        })
      })
    })
    const hasOnes = plans.map(({ mine }) => mine.some((l) => l.jp === 1))
    const later = spotsAll.map((spots, c) =>
      spots.map((_, i) =>
        spots.slice(i + 1).reduce<[number, number]>(
          (a, x) => [a[0] + oddRange(x.seg.length, hasOnes[c])[0], a[1] + oddRange(x.seg.length, hasOnes[c])[1]],
          [0, 0]
        )
      )
    )
    const lefts = plans.map(({ mine }) => new Map(mine.map((l) => [l.subjectId, l.jp])))
    const threeLefts = plans.map(({ mine }, c) => splitThrees(mine, spotsAll[c].map((x) => x.seg.length), rng))
    if (threeLefts.some((m) => !m)) continue

    const busy: { day: number; start: number; end: number; keys: string[] }[] = []
    const placed: Placed[] = []
    const used = new Set<string>()
    const cursor = plans.map(() => ({ i: 0, at: 0 }))
    let nodes = 0
    const limit = plans.length * 200

    /** pilihan yang sah untuk jam kosong pertama milik kelas ke-c */
    const optionsFor = (c: number) => {
      const { mine } = plans[c]
      const spots = spotsAll[c]
      const { i, at } = cursor[c]
      const { day, seg, part } = spots[i]
      const threeLeft = threeLefts[c]!
      const out: { l: Lesson; n: number; key: number }[] = []
      const ones = mine.filter((l) => l.jp === 1 && lefts[c].get(l.subjectId)).length
      const have = [...threeLeft.values()].reduce((a, n) => a + n, ones)
      const here = oddRange(seg.length - at, ones > 0)
      if (have < here[0] + later[c][i][0] || have > here[1] + later[c][i][1]) return out
      const space = seg.length - at
      for (const l of mine) {
        const need = lefts[c].get(l.subjectId)!
        if (!need || (!repeat && used.has(`${c}|${day}|${l.subjectId}`))) continue
        const wanted = config.onDays[l.subjectId]
        const offDay = !!wanted?.length && !wanted.includes(day)
        if (offDay && strictDays) continue
        // 1 JP hanya untuk mapel berjatah 1 JP, dan tidak boleh membuka jam sesudah istirahat
        const sizes = need === 1 ? (at > 0 || part === 0 ? [1] : []) : [2, 3]
        for (const n of sizes) {
          if (n > space || n > need) continue
          if (n === 3 && !threeLeft.get(l.subjectId)) continue
          if (n === 2 && need - 3 * (threeLeft.get(l.subjectId) ?? 0) < 2) continue
          if (space - n === 1 && !mine.some((o) => o.jp === 1)) continue
          const start = seg[at].start
          const end = seg[at + n - 1].end
          if (l.teacherId && !teacherFree(config, l.teacherId, day, start, end)) continue
          const keys = keysOf(l)
          if (keys.length && busy.some((b) => b.day === day && b.start < end && start < b.end && b.keys.some((k) => keys.includes(k)))) continue
          let key = -need * 2 - (shared.has(l) ? 6 : 0) + rng() * (attempt ? 16 : 3)
          if (space % 2 && n === 3) key -= 8
          if (config.early.includes(l.subjectId)) key += part === 0 ? -30 : 20
          if (wanted?.length) key += offDay ? 40 : -40
          out.push({ l, n, key })
        }
      }
      return out.sort((a, b) => a.key - b.key)
    }

    const search = (): boolean => {
      let pick = -1
      let options: { l: Lesson; n: number }[] = []
      for (let c = 0; c < plans.length; c++) {
        if (cursor[c].i === spotsAll[c].length) continue
        const open = optionsFor(c)
        if (pick < 0 || open.length < options.length) {
          pick = c
          options = open
        }
        if (!open.length) break
      }
      if (pick < 0) return true
      if (!options.length) {
        stuck = plans[pick].c.name
        return false
      }
      if (++nodes > limit) return false
      const c = pick
      const at0 = { ...cursor[c] }
      const { day, seg } = spotsAll[c][at0.i]
      for (const { l, n } of options) {
        const tag = `${c}|${day}|${l.subjectId}`
        const had = used.has(tag)
        const three = threeLefts[c]!
        used.add(tag)
        lefts[c].set(l.subjectId, lefts[c].get(l.subjectId)! - n)
        if (n === 3) three.set(l.subjectId, three.get(l.subjectId)! - 1)
        busy.push({ day, start: seg[at0.at].start, end: seg[at0.at + n - 1].end, keys: keysOf(l) })
        placed.push({ id: `${l.classId}-${day}-${seg[at0.at].jp}`, classId: l.classId, subjectId: l.subjectId, day, jp: seg[at0.at].jp, n })
        cursor[c] = at0.at + n === seg.length ? { i: at0.i + 1, at: 0 } : { i: at0.i, at: at0.at + n }
        if (search()) return true
        cursor[c] = at0
        placed.pop()
        busy.pop()
        lefts[c].set(l.subjectId, lefts[c].get(l.subjectId)! + n)
        if (n === 3) three.set(l.subjectId, three.get(l.subjectId)! + 1)
        if (!had) used.delete(tag)
        if (nodes > limit) break
      }
      return false
    }

    if (search()) {
      const notes = new Set<string>()
      for (const p of placed) {
        const who = `Kelas ${classes.find((c) => c.id === p.classId)?.name}: ${nameOf(p.subjectId)}`
        const wanted = config.onDays[p.subjectId]
        if (wanted?.length && !wanted.includes(p.day)) notes.add(`${who} terpaksa ditaruh di hari ${DAY_NAMES[p.day]}.`)
        const slot = dayGrid(config, p.day).slots[p.jp - 1]
        if (config.early.includes(p.subjectId) && slot.seg > 0) notes.add(`${who} ada yang tidak kebagian jam awal (hari ${DAY_NAMES[p.day]}).`)
      }
      for (const l of lessons) {
        if (!l.teacherId) notes.add(`Kelas ${classes.find((c) => c.id === l.classId)?.name}: belum ada wali kelas/guru untuk ${nameOf(l.subjectId)}.`)
      }
      return { placed, notes: [...notes] }
    }
  }
  const late = Object.values(config.maxEnd).some((t) => toMin(t) > 0)
  return {
    problems: [
      `Belum ketemu susunan yang pas (tersangkut di kelas ${stuck}). Coba tekan "Buat Jadwal" lagi, pindahkan istirahat, ${late ? 'longgarkan jam pulang maksimal, ' : ''}atau periksa apakah guru mapel mengajar terlalu banyak kelas / jam hadirnya terlalu sempit.`,
    ],
  }
}
