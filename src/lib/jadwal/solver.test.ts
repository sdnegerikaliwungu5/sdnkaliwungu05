import { describe, expect, test } from 'bun:test'
import { buildContext, feasibility, validate, type Klass, type Person } from './engine'
import { solve, type SolveInput } from './solver'
import { toMin } from './time'
import { DEFAULT_PREFS, emptyData, type Load, type ScheduleData } from './types'

const classes: Klass[] = [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: `${n}A`, level: n }))
const teachers: Person[] = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id, name: `Guru ${id}` }))

/** SD: guru kelas + guru PJOK (7) + guru agama (8) */
function school(): ScheduleData {
  const data = emptyData()
  data.rooms = [{ id: 'lap', name: 'Lapangan', type: 'lapangan' }]
  data.teachers = { '7': { maxJp: 40, days: { '6': { off: true } } } }
  const own: [string, number, string][] = [['Matematika', 6, '2+2+2'], ['Bahasa Indonesia', 8, ''], ['IPAS', 5, '2+2+1'], ['Pancasila', 4, ''], ['Seni', 3, ''], ['Muatan Lokal', 2, '']]
  for (const c of classes) {
    const load = (subject: string, jp: number, teacher: number, blocks = '', roomId = ''): Load => ({ id: `${c.id}-${subject}`, classId: c.id, subject, jp, teacherIds: [teacher], roomId, blocks })
    data.loads.push(...own.map(([s, jp, b]) => load(s, jp, c.id, b)), load('PJOK', 3, 7, '', 'lap'), load('Agama', 3, 8))
  }
  return data
}
const input = (data: ScheduleData, o: Partial<SolveInput> = {}): SolveInput => ({ data, classes, teachers, locked: [], prefs: DEFAULT_PREFS, timeLimitMs: 8000, ...o })

describe('solver', () => {
  const data = school()
  const result = solve(input(data))
  const ctx = buildContext(data, classes)

  test('jadwal SD 6 rombel lengkap tanpa pelanggaran', () => {
    expect(result.unplaced).toEqual([])
    expect(result.problems).toEqual([])
    expect(result.success).toBe(true)
    expect(validate(ctx, result.placed, teachers).ok).toBe(true)
  })
  test('JP per minggu pas, hari libur guru dihormati', () => {
    for (const l of data.loads) expect(result.placed.filter((p) => p.ref === l.id).reduce((a, p) => a + p.n, 0)).toBe(l.jp)
    expect(result.placed.filter((p) => p.ref.endsWith('PJOK') && p.day === 6)).toEqual([])
  })
  test('tidak ada pelajaran saat istirahat atau lewat jam pulang', () => {
    for (const p of result.placed) {
      expect(p.end).toBeLessThanOrEqual(toMin(p.day === 5 ? '11:30' : '12:10'))
      expect(p.start < toMin('09:00') && p.end > toMin('08:45') && p.day !== 1).toBe(false)
    }
  })
  test('JP harian merata (hari biasa selisih maksimal 1)', () => {
    for (const c of classes) {
      const loads = [1, 2, 3, 4, 6].map((d) => result.placed.filter((p) => p.day === d && p.ref.startsWith(`${c.id}-`)).reduce((a, p) => a + p.n, 0))
      expect(Math.max(...loads) - Math.min(...loads)).toBeLessThanOrEqual(1)
    }
  })
  test('blok terkunci tidak dipindah', () => {
    const keep = { ...result.placed.find((p) => p.ref === '3-Matematika')!, locked: true }
    const again = solve(input(data, { locked: [keep], seed: 99 }))
    expect(again.unplaced).toEqual([])
    expect(again.problems).toEqual([])
    expect(again.success).toBe(true)
    expect(again.placed.find((p) => p.id === keep.id)).toEqual(keep)
  })
  test('mustahil: tidak disebut berhasil dan alasannya ada', () => {
    const bad = school()
    bad.teachers['7'] = { maxJp: 40, days: Object.fromEntries([2, 3, 4, 5, 6].map((d) => [d, { off: true }])) }
    expect(feasibility(buildContext(bad, classes), teachers).join(' ')).toContain('jam yang tersedia hanya')
    const out = solve(input(bad, { timeLimitMs: 1500 }))
    expect(out.success).toBe(false)
    expect(out.unplaced.length).toBeGreaterThan(0)
    expect(out.unplaced[0].reason.length).toBeGreaterThan(0)
    // yang sudah ditempatkan tetap tidak bentrok
    expect(Object.keys(validate(buildContext(bad, classes), out.placed, teachers).byId)).toEqual([])
  })
  test('mapel pilihan paralel lintas rombel + team teaching', () => {
    const d = emptyData()
    d.groups = [{ id: 'g', name: 'Pilihan A', classIds: [5, 6], jp: 4, blocks: '2+2', options: [
      { id: 'a', subject: 'Biologi', teacherIds: [1, 2], roomId: '', nis: ['10'] },
      { id: 'b', subject: 'Ekonomi', teacherIds: [3], roomId: '', nis: ['10'] },
    ] }]
    d.loads = [{ id: 'x', classId: 5, subject: 'Matematika', jp: 6, teacherIds: [1], roomId: '', blocks: '' }]
    const two = classes.slice(4)
    const out = solve(input(d, { classes: two, timeLimitMs: 2000 }))
    expect(out.unplaced).toEqual([])
    expect(validate(buildContext(d, two), out.placed, teachers).byId).toEqual({})
    expect(feasibility(buildContext(d, two), teachers).join(' ')).toContain('NIS 10')
  })
  test('edit manual yang bentrok ditandai dengan alasan', () => {
    const [a, b] = result.placed.filter((p) => p.ref.startsWith('1-'))
    const report = validate(ctx, result.placed.map((p) => (p.id === b.id ? { ...p, day: a.day, start: a.start, end: a.end, n: a.n } : p)), teachers)
    expect(report.ok).toBe(false)
    expect(report.byId[a.id].join()).toContain('kelas bentrok')
  })
})
