import { describe, expect, test } from 'bun:test'
import { buildContext, validate } from './engine'
import { planDays, swapInDay, tidy } from './tidy'
import { segments } from './time'
import { DEFAULT_PREFS, emptyData } from './types'

const classes = [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: `${n}`, level: n }))
const teachers = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: n, name: `Guru ${n}` }))

function sample(jp: [string, number, number?][], days: 5 | 6 = 6) {
  const data = emptyData()
  data.settings.schoolDays = days
  // sekolah 5 hari pulang lebih siang
  if (days === 5) data.settings.base.end = '13:00'
  data.settings.base.breaks = [{ afterJp: 3, minutes: 15 }]
  for (const c of classes)
    for (const [subject, n, teacher] of jp)
      data.loads.push({ id: `${c.id}-${subject}`, classId: c.id, subject, jp: n, teacherIds: [teacher ?? c.id], roomId: '', blocks: '' })
  return buildContext(data, classes)
}

const SD: [string, number, number?][] = [
  ['Agama', 4, 7], ['Pancasila', 5], ['Bahasa Indonesia', 8], ['Matematika', 6], ['IPAS', 5], ['PJOK', 3, 8], ['Seni', 3], ['Mulok', 2],
]

describe('penyusun rapi', () => {
  test('memenuhi aturan: rata, berurutan, min 2 JP, tanpa 1 JP setelah istirahat', () => {
    for (const days of [5, 6] as const) {
      for (let seed = 1; seed <= 5; seed++) {
        const ctx = sample(SD, days)
        const result = tidy(ctx, teachers, DEFAULT_PREFS, 6000, seed)
        if (!('placed' in result)) throw new Error(result.problems.join(' '))
        const report = validate(ctx, result.placed, teachers)
        expect(report.general).toEqual([])
        expect(report.byId).toEqual({})
        expect(report.ok).toBe(true)
        expect(result.placed.every((p) => p.n >= 2)).toBe(true)
        for (const c of classes) {
          const ends: number[] = []
          for (const [day, info] of ctx.days.get(c.id)!) {
            const mine = result.placed.filter((p) => p.day === day && p.ref.startsWith(`${c.id}-`))
            const filled = info.periods.filter((x) => x.type === 'jp' && mine.some((p) => x.start >= p.start && x.end <= p.end))
            // berurutan sejak jam pertama
            expect(filled).toEqual(info.periods.filter((x) => x.type === 'jp').slice(0, filled.length))
            for (const seg of segments(info.periods)) expect(seg.filter((x) => filled.includes(x)).length).not.toBe(1)
            if (day !== 5 && filled.length) ends.push(filled.at(-1)!.end)
          }
          // selain Jumat, jam pulang berselisih paling banyak 2 JP
          expect(Math.max(...ends) - Math.min(...ends)).toBeLessThanOrEqual(70)
        }
      }
    }
  }, 60_000)
  test('JP kebanyakan dijelaskan, bukan dipaksakan', () => {
    const result = tidy(sample([['Matematika', 60]]), teachers, DEFAULT_PREFS)
    expect('problems' in result && result.problems[0]).toContain('tidak muat')
  })
  test('tidak pernah menyisakan potongan 1 JP', () => {
    const periods = [...sample(SD).days.get(1)!.values()].map((d) => d.periods)
    expect(planDays(1, periods)).toBeNull()
  })
  test('tukar blok beda panjang di hari yang sama', () => {
    const periods = sample(SD).days.get(1)!.get(2)!.periods
    const jp = periods.filter((p) => p.type === 'jp')
    const block = (id: string, at: number, n: number) => ({ id, ref: id, day: 2, n, start: jp[at].start, end: jp[at + n - 1].end })
    // segmen: 3 | sisanya
    expect(swapInDay(periods, [block('a', 0, 3), block('b', 3, 2)], 'a', 'b')).toBeNull()
    const ok = swapInDay(periods, [block('a', 0, 2), block('b', 2, 1)], 'a', 'b')!
    expect(ok.map((p) => [p.id, p.start])).toEqual([['b', jp[0].start], ['a', jp[1].start]])
  })
})
