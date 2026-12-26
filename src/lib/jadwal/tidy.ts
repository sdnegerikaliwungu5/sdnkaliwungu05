/**
 * Penyusun jadwal "rapi" (SD): jam pulang antarhari diusahakan sama, tiap pertemuan
 * 2–3 JP, pelajaran berurutan tanpa jam kosong, dan tidak ada 1 JP sendirian
 * setelah istirahat/upacara. Mapel yang jatahnya memang hanya 1 JP selalu
 * ditempel sesudah pelajaran lain.
 */
import { unavailable, type Context, type Person, type Source } from './engine'
import { overlaps, segments, type Period } from './time'
import type { Placed, Preferences } from './types'

/** jumlah JP yang boleh diisi pada satu hari tanpa menyisakan potongan 1 JP */
export function allowedLoads(periods: Period[]): number[] {
  const out = [0]
  let before = 0
  for (const seg of segments(periods)) {
    for (let k = 2; k <= seg.length; k++) out.push(before + k)
    // potongan 1 JP di tengah hari tidak bisa dilewati tanpa membuat jam nyempil
    if (seg.length < 2 && before > 0) break
    before += seg.length
  }
  return [...new Set(out)]
}

/** berapa blok 3 JP yang bisa (dan harus) ada dalam n JP; sisanya blok 2 JP */
export function threes(n: number): [number, number] {
  const min = n % 2
  let max = Math.floor(n / 3)
  if ((max - min) % 2) max--
  return [min, Math.max(min, max)]
}

/**
 * bagi JP seminggu ke tiap hari dengan selisih jam pulang sekecil mungkin.
 * supply = [paling sedikit, paling banyak] blok 3 JP yang dimiliki mapel kelas itu:
 * bagian hari yang ganjil hanya bisa diisi bila ada blok 3 JP.
 */
export function planDays(total: number, days: Period[][], supply: [number, number] = [0, 99]): number[] | null {
  return dayPlans(total, days, supply)[0]?.loads ?? null
}

/** semua pembagian yang sah, yang jam pulangnya paling rata di urutan pertama */
export function dayPlans(total: number, days: Period[][], supply: [number, number] = [0, 99]) {
  const options = days.map((periods) => {
    const jp = periods.filter((p) => p.type === 'jp')
    return allowedLoads(periods).map((n) => {
      let left = n
      let min = 0
      let max = 0
      for (const seg of segments(periods)) {
        const size = Math.min(left, seg.length)
        left -= size
        if (size < 2) continue
        const [a, b] = threes(size)
        min += a
        max += b
      }
      return { n, min, max, end: n ? jp[n - 1].end : (periods[0]?.start ?? 0) }
    })
  })
  const rest = options.map((_, i) => options.slice(i).reduce((a, o) => a + Math.max(...o.map((x) => x.n)), 0))
  const found: { loads: number[]; spread: number; score: number }[] = []
  const pick: { n: number; min: number; max: number; end: number }[] = []
  const walk = (i: number, left: number) => {
    if (i === options.length) {
      if (left) return
      if (pick.reduce((a, x) => a + x.min, 0) > supply[1] || pick.reduce((a, x) => a + x.max, 0) < supply[0]) return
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

interface Busy {
  day: number
  start: number
  end: number
  keys: string[]
}
interface Spot {
  day: number
  seg: Period[]
  /** bagian hari (0 = sebelum istirahat pertama) */
  part: number
}

const PJOK = /pjok|jasmani|olahraga/i
const MATH = /matematika|\bmtk\b/i

export type TidyResult = { placed: Placed[] } | { problems: string[] }

/** jumlah blok 3 JP per mapel yang totalnya cocok dengan bagian-bagian hari */
function splitThrees(mine: Source[], pieces: number[], rng: () => number): Map<string, number> | null {
  const [low, high] = pieces.reduce<[number, number]>((a, n) => [a[0] + threes(n)[0], a[1] + threes(n)[1]], [0, 0])
  for (let tries = 0; tries < 20; tries++) {
    const out = new Map<string, number>()
    let total = 0
    for (const s of mine) {
      const [min] = s.jp < 2 ? [0] : threes(s.jp)
      out.set(s.ref, min)
      total += min
    }
    const target = low + Math.floor(rng() * (high - low + 1))
    for (;;) {
      // tambah dua blok 3 (= tiga blok 2) pada mapel acak sampai cukup
      const open = mine.filter((s) => s.jp >= 2 && out.get(s.ref)! + 2 <= threes(s.jp)[1])
      if (total >= target || !open.length) break
      const s = open[Math.floor(rng() * open.length)]
      out.set(s.ref, out.get(s.ref)! + 2)
      total += 2
    }
    if (total >= low && total <= high) return out
  }
  return null
}

export function tidy(ctx: Context, teachers: Person[], prefs: Preferences, timeLimitMs = 6000, seed = 1): TidyResult {
  if (ctx.data.groups.length) return { problems: ['Ada kelompok mapel pilihan. Gunakan Pengaturan lanjutan untuk menyusunnya.'] }
  const problems: string[] = []
  const plans = ctx.classes.flatMap((c) => {
    const mine = ctx.list.filter((s) => s.classIds.includes(c.id) && s.jp > 0)
    if (!mine.length) return []
    const days = [...ctx.days.get(c.id)!].map(([day, info]) => ({ day, periods: info.periods }))
    const total = mine.reduce((a, s) => a + s.jp, 0)
    const supply = mine.reduce<[number, number]>(
      (a, s) => (s.jp < 2 ? a : [a[0] + threes(s.jp)[0], a[1] + threes(s.jp)[1]]),
      [0, 0]
    )
    const options = dayPlans(total, days.map((d) => d.periods), supply)
    if (!options.length) {
      const max = days.reduce((a, d) => a + Math.max(...allowedLoads(d.periods)), 0)
      problems.push(
        total > max
          ? `Kelas ${c.name}: ${total} JP tidak muat (paling banyak ${max} JP). Mundurkan batas jam pulang atau kurangi JP.`
          : `Kelas ${c.name}: letak istirahat tidak cocok dengan jumlah JP, pasti ada 1 JP yang nyempil. Coba satu istirahat saja setelah JP ke-3.`
      )
      return []
    }
    for (const s of mine) if (!s.teacherIds.length) problems.push(`Kelas ${c.name}, ${s.label}: guru belum dipilih.`)
    const spotsOf = (loads: number[]): Spot[] =>
      days.flatMap(({ day, periods }, i) => {
        let left = loads[i]
        return segments(periods).flatMap((seg, part) => {
          const take = seg.slice(0, left)
          left -= take.length
          return take.length ? [{ day, seg: take, part }] : []
        })
      })
    return [{ c, mine, options, spotsOf }]
  })
  for (const t of teachers) {
    const load = ctx.list.filter((s) => s.teacherIds.includes(t.id)).reduce((a, s) => a + s.jp, 0)
    const max = ctx.data.teachers[t.id]?.maxJp
    if (max !== undefined && load > max) problems.push(`${t.name}: ${load} JP melebihi maksimal ${max} JP.`)
    // seorang guru tidak bisa mengajar lebih banyak dari jam yang ada dalam seminggu
    const slots = Math.max(0, ...[...ctx.days.values()].map((week) =>
      [...week.values()].reduce((a, d) => a + d.periods.filter((p) => p.type === 'jp').length, 0)))
    if (load > slots) problems.push(`${t.name}: harus mengajar ${load} JP, padahal seminggu hanya ada ${slots} JP. Bagi ke guru lain.`)
  }
  if (problems.length) return { problems }
  if (!plans.length) return { problems: ['Isi dulu jumlah JP tiap mata pelajaran.'] }

  const keysOf = (s: Source) => [...s.teacherIds.map((t) => `g${t}`), ...s.roomIds.map((r) => `r${r}`)]
  // mapel yang gurunya mengajar di beberapa kelas lebih sulit dijadwalkan → dahulukan
  const shared = new Set(
    ctx.list.filter((s) => ctx.list.some((o) => o.classIds[0] !== s.classIds[0] && o.teacherIds.some((t) => s.teacherIds.includes(t)))).map((s) => s.ref)
  )
  let state = seed
  const rng = () => ((state = (state * 48271) % 2147483647) / 2147483647)
  const deadline = Date.now() + timeLimitMs
  let stuck = ''

  for (let attempt = 0; attempt === 0 || Date.now() < deadline; attempt++) {
    // setelah banyak gagal, mapel yang sama boleh dua kali sehari
    const repeat = attempt >= 60
    const busy: Busy[] = []
    const placed: Placed[] = []
    // hari yang panjang digilir antarkelas agar guru mapel khusus kebagian waktu;
    // bila terus gagal, jam pulang boleh berselisih sedikit lebih jauh
    const slack = attempt < 40 ? 0 : attempt < 120 ? 20 : 50
    const spotsAll = plans.map(({ options, spotsOf }) => {
      const fit = options.filter((o) => o.spread <= options[0].spread + slack)
      return spotsOf(fit[attempt ? Math.floor(rng() * fit.length) : 0].loads)
    })
    // blok 3 JP yang dibutuhkan bagian hari sesudah spot ke-i, per kelas
    const later = spotsAll.map((spots) =>
      spots.map((_, i) => spots.slice(i + 1).reduce<[number, number]>(
        (a, x) => [a[0] + threes(x.seg.length)[0], a[1] + threes(x.seg.length)[1]], [0, 0])))
    const lefts = plans.map(({ mine }) => new Map(mine.map((s) => [s.ref, s.jp])))
    // tetapkan dulu tiap mapel dipecah jadi berapa blok 3 JP (sisanya 2 JP), pas dengan bagian hari
    const lefts3 = plans.map(({ mine }, c) => splitThrees(mine, spotsAll[c].map((x) => x.seg.length), rng))
    if (lefts3.some((m) => !m)) continue
    const used = new Set<string>()
    const cursor = plans.map(() => ({ i: 0, at: 0 }))
    let nodes = 0
    const limit = plans.length * 150

    /** pilihan yang sah untuk jam kosong pertama milik kelas ke-c */
    const optionsFor = (c: number) => {
      const { mine } = plans[c]
      const spots = spotsAll[c]
      const { i, at } = cursor[c]
      const { day, seg, part } = spots[i]
      const left = lefts[c]
      const options: { s: Source; n: number; key: number }[] = []
      // pangkas lebih awal: sisa blok 3 JP harus pas dengan sisa bagian hari
      const threeLeft = lefts3[c]!
      const have = [...threeLeft.values()].reduce((a, n) => a + n, 0)
      const here = threes(seg.length - at)
      if (have < here[0] + later[c][i][0] || have > here[1] + later[c][i][1]) return options
      const space = seg.length - at
      for (const s of mine) {
        const need = left.get(s.ref)!
        if (!need || (!repeat && used.has(`${c}|${day}|${s.ref}`))) continue
        // 1 JP hanya untuk mapel berjatah 1 JP, dan tidak boleh membuka jam sesudah istirahat
        const sizes = need === 1 ? (at > 0 || part === 0 ? [1] : []) : [2, 3]
        for (const n of sizes) {
          if (n > space || n > need) continue
          if (n === 3 && !threeLeft.get(s.ref)) continue
          // blok 2 JP hanya dari jatah di luar blok 3 JP
          if (n === 2 && need - 3 * (threeLeft.get(s.ref) ?? 0) < 2) continue
          if (space - n === 1 && !mine.some((o) => o.jp === 1)) continue
          const time = { start: seg[at].start, end: seg[at + n - 1].end }
          if (s.teacherIds.some((t) => unavailable(ctx.data, t, day, time.start, time.end))) continue
          const keys = keysOf(s)
          if (busy.some((b) => b.day === day && overlaps(b, time) && b.keys.some((k) => keys.includes(k)))) continue
          let key = -need * 2 - (shared.has(s.ref) ? 6 : 0) + rng() * (attempt ? 16 : 3)
          // bagian hari ganjil butuh blok 3: coba dulu
          if (space % 2 && n === 3) key -= 8
          if (prefs.pjokPagi && PJOK.test(s.label)) key += part * 12
          if (prefs.mtkBukanAkhir && MATH.test(s.label) && spots[i + 1]?.day !== day && at + n === seg.length) key += 6
          options.push({ s, n, key })
        }
      }
      return options.sort((a, b) => a.key - b.key)
    }

    const search = (): boolean => {
      // isi dulu kelas yang pilihannya paling sempit
      let pick = -1
      let options: { s: Source; n: number }[] = []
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
      for (const { s, n } of options) {
        const time = { day, start: seg[at0.at].start, end: seg[at0.at + n - 1].end }
        const tag = `${c}|${day}|${s.ref}`
        const had = used.has(tag)
        used.add(tag)
        lefts[c].set(s.ref, lefts[c].get(s.ref)! - n)
        if (n === 3) lefts3[c]!.set(s.ref, lefts3[c]!.get(s.ref)! - 1)
        busy.push({ ...time, keys: keysOf(s) })
        placed.push({ id: `${s.ref}#${day}#${time.start}`, ref: s.ref, n, ...time })
        cursor[c] = at0.at + n === seg.length ? { i: at0.i + 1, at: 0 } : { i: at0.i, at: at0.at + n }
        if (search()) return true
        cursor[c] = at0
        placed.pop()
        busy.pop()
        lefts[c].set(s.ref, lefts[c].get(s.ref)! + n)
        if (n === 3) lefts3[c]!.set(s.ref, lefts3[c]!.get(s.ref)! + 1)
        if (!had) used.delete(tag)
        if (nodes > limit) break
      }
      return false
    }
    if (search()) return { placed }
  }
  return {
    problems: [
      `Belum ketemu susunan yang rapi (tersangkut di kelas ${stuck}). Coba tekan lagi, pindahkan istirahat (setelah JP ke-3 atau ke-4), mundurkan batas jam pulang, atau cek apakah guru mapel khusus mengajar terlalu banyak kelas.`,
    ],
  }
}

/**
 * Tukar urutan dua blok di hari yang sama walau panjangnya beda, lalu rapatkan lagi.
 * null bila hasilnya memotong istirahat.
 */
export function swapInDay(periods: Period[], day: Placed[], a: string, b: string): Placed[] | null {
  const jp = periods.filter((p) => p.type === 'jp')
  const groups = segments(periods)
  const order = [...day].sort((x, y) => x.start - y.start)
  const i = order.findIndex((p) => p.id === a)
  const j = order.findIndex((p) => p.id === b)
  if (i < 0 || j < 0) return null
  let at = jp.findIndex((p) => p.start === order[0].start)
  ;[order[i], order[j]] = [order[j], order[i]]
  const out: Placed[] = []
  for (const p of order) {
    const slot = jp.slice(at, at + p.n)
    if (at < 0 || slot.length < p.n || !groups.some((g) => g.includes(slot[0]) && g.includes(slot[slot.length - 1]))) return null
    out.push({ ...p, day: order[0].day, start: slot[0].start, end: slot[slot.length - 1].end })
    at += p.n
  }
  return out
}
