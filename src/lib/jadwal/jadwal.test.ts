import { describe, expect, test } from 'bun:test'
import { KOKU, buildLessons, dayGrid, defaultConfig, subjectColor, toTime, type Config, type Klass, type Lesson, type Placed } from './model'
import { moveBlock, problemAt } from './move'
import { solve, type SolveInput, type SolveResult } from './solve'

/** 6 kelas; mapel 1..7; PJOK (6) dan Agama (7) dipegang guru khusus */
function school(patch: Partial<Config> = {}, agama = [1, 2, 3, 4, 5, 6]) {
  const classes: Klass[] = [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: `${n}A`, level: n, homeroomId: n }))
  const subjects = [1, 2, 3, 4, 5, 6, 7]
  const config: Config = { ...defaultConfig(), ...patch }
  const need = [8, 6, 5, 4, 2, 3, 4]
  for (const c of classes) subjects.forEach((s, i) => (config.jp[`${s}:${c.level}`] = need[i]))
  config.guru = [
    { id: 'a', teacherId: 10, subjectId: 6, classIds: [1, 2, 3, 4, 5, 6] },
    { id: 'b', teacherId: 11, subjectId: 7, classIds: agama },
  ]
  const classSubjects = Object.fromEntries(classes.map((c) => [c.id, subjects]))
  return { config, classes, lessons: buildLessons(config, classes, classSubjects) }
}
const input = (s: ReturnType<typeof school>): SolveInput => ({ ...s, subjectNames: {}, teacherNames: {}, seed: 7 })

function check(s: ReturnType<typeof school>, result: SolveResult): Placed[] {
  if (!('placed' in result)) throw new Error(result.problems.join(' | '))
  const { placed } = result
  const ctx = { ...s, teacherNames: {} }
  for (const p of placed) expect(problemAt(ctx, p, placed)).toBeNull()
  for (const l of s.lessons) {
    const got = placed.filter((p) => p.classId === l.classId && p.subjectId === l.subjectId).reduce((a, p) => a + p.n, 0)
    expect(got).toBe(l.jp)
  }
  for (const c of s.classes) {
    for (let day = 1; day <= s.config.days; day++) {
      const mine = placed.filter((p) => p.classId === c.id && p.day === day).sort((a, b) => a.jp - b.jp)
      let next = 1
      for (const p of mine) {
        expect(p.jp).toBe(next) // tanpa jam kosong & tanpa tumpang tindih
        next += p.n
      }
      const slots = dayGrid(s.config, day).slots.slice(0, next - 1)
      for (const seg of new Set(slots.map((x) => x.seg))) expect(slots.filter((x) => x.seg === seg).length).toBeGreaterThan(1)
    }
  }
  return placed
}

describe('penyusun jadwal', () => {
  test('6 kelas tanpa bentrok guru dan tanpa jam nyempil', () => {
    const s = school()
    check(s, solve(input(s)))
  })

  test('5 hari + kokurikuler + pembiasaan + jam pulang Jumat', () => {
    const s = school({
      days: 5,
      koku: true,
      breaks: [{ afterJp: 4, minutes: 15 }],
      habits: [{ id: 'u', name: 'Upacara', minutes: 35, days: [1] }],
      maxEnd: { '5': '11:00' },
    })
    const placed = check(s, solve(input(s)))
    expect(placed.filter((p) => p.classId === 1 && p.subjectId === KOKU).reduce((a, p) => a + p.n, 0)).toBe(7)
  })

  test('mapel diminta di hari tertentu dan guru tidak hadir dihormati', () => {
    // agama sebagian dipegang wali kelas: cukup ruang untuk memenuhi semua permintaan
    const s = school({ onDays: { '5': [3] }, teacherRules: { '10': { days: { '6': { to: '08:45' } } } } }, [1, 2, 3])
    const placed = check(s, solve(input(s)))
    expect(placed.filter((p) => p.subjectId === 5).every((p) => p.day === 3)).toBe(true)
    expect(placed.filter((p) => p.subjectId === 6 && p.day === 6).every((p) => p.jp + p.n <= 4)).toBe(true)
  })

  test('menjelaskan bila beban guru tidak mungkin', () => {
    const s = school({ teacherRules: { '10': { maxJp: 5 } } })
    const result = solve(input(s))
    expect('problems' in result && result.problems[0]).toContain('beban maksimal')
  })
})

describe('susunan jam & geser', () => {
  const config = defaultConfig()
  const classes: Klass[] = [
    { id: 1, name: '1A', level: 1, homeroomId: 1 },
    { id: 2, name: '2A', level: 2, homeroomId: 2 },
  ]
  const lessons: Lesson[] = [
    { classId: 1, subjectId: 1, jp: 2, teacherId: 9, roomId: '' },
    { classId: 1, subjectId: 2, jp: 2, teacherId: 1, roomId: '' },
    { classId: 2, subjectId: 1, jp: 2, teacherId: 9, roomId: '' },
  ]
  const ctx = { config, classes, lessons, teacherNames: { 9: 'Pak Budi' } }
  const placed: Placed[] = [
    { id: 'a', classId: 1, subjectId: 1, day: 1, jp: 1, n: 2 },
    { id: 'b', classId: 1, subjectId: 2, day: 2, jp: 1, n: 2 },
    { id: 'c', classId: 2, subjectId: 1, day: 3, jp: 1, n: 2 },
  ]

  test('istirahat memisahkan bagian hari', () => {
    const { slots } = dayGrid(config, 1)
    expect(toTime(slots[3].start)).toBe('09:00')
    expect([slots[2].seg, slots[3].seg]).toEqual([0, 1])
  })

  test('menukar dua blok', () => {
    const out = moveBlock(ctx, placed, 'a', 2, 1)
    expect('placed' in out && out.placed.map((p) => p.day)).toEqual([2, 1, 3])
  })

  test('menolak guru bentrok dan terpotong istirahat', () => {
    expect(moveBlock(ctx, placed, 'a', 3, 1)).toEqual({ error: 'Pak Budi sedang mengajar di kelas 2A pada jam itu' })
    expect(moveBlock(ctx, placed, 'a', 4, 3)).toEqual({ error: 'Pelajaran akan terpotong istirahat' })
  })

  test('warna tiap mapel berbeda', () => {
    const ids = Array.from({ length: 20 }, (_, i) => i + 1)
    expect(new Set(ids.map((i) => subjectColor(i, ids).background)).size).toBe(20)
  })
})
