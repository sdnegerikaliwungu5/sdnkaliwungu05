import { describe, expect, test } from 'bun:test'
import { blockSlots, buildDay, capacity, distributeDaily, clash, lessonProblems, parseBlocks, resolveDay, schoolDays, toMin, toTime, type Lesson } from './time'
import { buildContext, feasibility } from './engine'
import { fromSheets, toSheets } from './excel'
import { DEFAULT_SETTINGS, emptyData, type Settings } from './types'

const at = (s: string, e: string) => ({ start: toMin(s), end: toMin(e) })
const show = (s: Settings, level: number, day: number) =>
  buildDay(resolveDay(s, level, day)).map((p) => `${p.type}:${toTime(p.start)}-${toTime(p.end)}`)
const lesson = (id: string, o: Partial<Lesson>): Lesson => ({ id, day: 1, classIds: [1], teacherIds: [1], roomIds: [], ...at('07:00', '07:35'), ...o })

describe('bentrok', () => {
  test('dicek dari jam, bukan nomor JP (durasi JP berbeda)', () => {
    // JP ke-2 kelas 35' (07:35-08:10) menimpa JP ke-1 kelas 45' (07:00-07:45)
    expect(clash(lesson('a', { ...at('07:00', '07:45') }), lesson('b', { classIds: [2], ...at('07:35', '08:10') }))).toEqual(['guru'])
  })
  test('bersambung tepat tidak bentrok; hari lain tidak bentrok', () => {
    expect(clash(lesson('a', {}), lesson('b', { ...at('07:35', '08:10') }))).toEqual([])
    expect(clash(lesson('a', {}), lesson('b', { day: 2 }))).toEqual([])
  })
  test('kelas, ruangan, dan team teaching', () => {
    expect(clash(lesson('a', { roomIds: ['lab'] }), lesson('b', { teacherIds: [2], roomIds: ['lab'] }))).toEqual(['kelas', 'ruangan'])
    expect(clash(lesson('a', { teacherIds: [1, 2] }), lesson('b', { classIds: [2], teacherIds: [3, 2] }))).toEqual(['guru'])
  })
})

describe('istirahat', () => {
  test('susunan default SD', () => {
    expect(show(DEFAULT_SETTINGS, 4, 2)).toEqual([
      'jp:07:00-07:35', 'jp:07:35-08:10', 'jp:08:10-08:45', 'break:08:45-09:00', 'jp:09:00-09:35', 'jp:09:35-10:10',
      'break:10:10-10:25', 'jp:10:25-11:00', 'jp:11:00-11:35', 'jp:11:35-12:10',
    ])
  })
  test('pelajaran yang menimpa istirahat ditandai', () => {
    const plan = resolveDay(DEFAULT_SETTINGS, 4, 2)
    expect(lessonProblems(at('08:30', '09:05'), buildDay(plan), plan)).toEqual(['istirahat'])
    expect(lessonProblems(at('09:00', '09:35'), buildDay(plan), plan)).toEqual([])
  })
  test('blok tidak terpotong istirahat kecuali diizinkan', () => {
    const periods = buildDay(resolveDay(DEFAULT_SETTINGS, 4, 2))
    const breaks = periods.filter((p) => p.type === 'break')
    for (const slot of blockSlots(periods, 3)) {
      expect(breaks.some((b) => slot.start < b.end && b.start < slot.end)).toBe(false)
    }
    expect(blockSlots(periods, 3).length).toBe(2)
    expect(blockSlots(periods, 4)).toEqual([])
    expect(blockSlots(periods, 4, true).length).toBeGreaterThan(0)
  })
  test('upacara Senin dihitung JP atau tidak', () => {
    expect(capacity(buildDay(resolveDay(DEFAULT_SETTINGS, 4, 1)))).toBe(7)
    const s = structuredClone(DEFAULT_SETTINGS)
    s.days['1'].ceremony!.countsJp = false
    expect(capacity(buildDay(resolveDay(s, 4, 1)))).toBe(7)
    s.base.end = '13:00'
    expect(capacity(buildDay(resolveDay(s, 4, 1)))).toBe(8)
  })
})

describe('jam pulang', () => {
  test('Jumat selesai paling lambat 11.30', () => {
    const periods = buildDay(resolveDay(DEFAULT_SETTINGS, 6, 5))
    expect(periods.at(-1)!.end).toBeLessThanOrEqual(toMin('11:30'))
    expect(capacity(periods)).toBe(6)
  })
  test('tidak ada periode melewati batas, di semua kombinasi', () => {
    for (const jp of [35, 40, 45]) {
      for (const level of [1, 6]) {
        const s = structuredClone(DEFAULT_SETTINGS)
        s.base.jp = jp
        for (const day of schoolDays(s, level)) {
          const plan = resolveDay(s, level, day)
          for (const p of buildDay(plan)) expect(p.end).toBeLessThanOrEqual(toMin(plan.end))
        }
      }
    }
  })
  test('batas pulang per kelas tidak memperpanjang Jumat', () => {
    const s = structuredClone(DEFAULT_SETTINGS)
    s.levels['6'] = { end: '14:00' }
    s.levels['1'] = { end: '10:10', schoolDays: 5 }
    expect(resolveDay(s, 6, 5).end).toBe('11:30')
    expect(resolveDay(s, 6, 2).end).toBe('14:00')
    expect(resolveDay(s, 1, 5).end).toBe('10:10')
    expect(schoolDays(s, 1)).toEqual([1, 2, 3, 4, 5])
  })
  test('pelajaran lewat jam pulang ditandai', () => {
    const plan = resolveDay(DEFAULT_SETTINGS, 4, 5)
    expect(lessonProblems(at('11:00', '11:35'), buildDay(plan), plan)).toEqual(['jam pulang'])
  })
})

describe('pemerataan JP', () => {
  test('hari biasa berselisih maksimal 1, hari pendek sebatas kapasitas', () => {
    const caps = [7, 8, 8, 8, 6, 8]
    for (let total = 0; total <= 45; total++) {
      const load = distributeDaily(total, caps)!
      expect(load.reduce((a, b) => a + b, 0)).toBe(total)
      load.forEach((v, i) => expect(v).toBeLessThanOrEqual(caps[i]))
      // selisih > 1 hanya boleh karena hari yang lebih sedikit sudah penuh
      load.forEach((v, i) => load.forEach((w) => w - v > 1 && expect(v).toBe(caps[i])))
    }
  })
  test('kapasitas tidak cukup', () => expect(distributeDaily(50, [8, 8, 8, 8, 6, 8])).toBeNull())
})

describe('data', () => {
  const classes = [{ id: 1, name: '2A', level: 2 }]
  const teachers = [{ id: 7, nip: '1985', name: 'Bu Siti' }]
  const data = () => ({
    ...emptyData(),
    rooms: [{ id: 'r', name: 'Lapangan', type: 'lapangan' as const }],
    groups: [],
    teachers: { '7': { maxJp: 4, days: { '2': { off: true }, '3': { from: '07:00', to: '10:00' } } } },
    loads: [{ id: 'l', classId: 1, subject: 'PJOK', jp: 5, teacherIds: [7], roomId: 'r', blocks: '2+2', allowSplit: false }],
  })
  test('pola blok dan beban maksimal', () => {
    expect(parseBlocks('2+2+1')).toEqual([2, 2, 1])
    expect(parseBlocks('2+x')).toBeNull()
    const issues = feasibility(buildContext(data(), classes), teachers).join('\n')
    expect(issues).toContain('tidak berjumlah 5 JP')
    expect(issues).toContain('melebihi maksimal 4 JP')
  })
  test('ekspor lalu impor menghasilkan data yang sama', () => {
    const before = data()
    const sheets = Object.fromEntries(toSheets(before, { classes, teachers }).map((s) => [s.name, s.rows]))
    const after = fromSheets({ ...emptyData(), rooms: before.rooms }, { classes, teachers }, sheets)
    expect(after.errors).toEqual([])
    expect(after.data.teachers).toEqual(before.teachers)
    expect(after.data.loads.map(({ id, ...l }) => (void id, l))).toEqual(before.loads.map(({ id, ...l }) => (void id, l)))
  })
})
