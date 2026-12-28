import { expect, test } from 'bun:test'
import { averageOf, rankByAverage, rankWord } from './peringkat'
import { ekskulSheet, kokurikulerSheet, parseEkskul, parseKokurikuler } from './rapor-excel'

const students = [
  { id: 1, nis: '001', name: 'Aisyah' },
  { id: 2, nis: '002', name: 'Rohman' },
]

test('peringkat: nilai sama berbagi peringkat', () => {
  expect(averageOf([92, null, 91])).toBe(91.5)
  const r = rankByAverage([{ id: 1, average: 90 }, { id: 2, average: 91 }, { id: 3, average: 90 }, { id: 4, average: null }])
  expect([r.get(1), r.get(2), r.get(3), r.has(4)]).toEqual([2, 1, 2, false])
  expect([1, 2, 4, 11, 12, 21].map(rankWord)).toEqual(['PERTAMA', 'KEDUA', 'KEEMPAT', 'KESEBELAS', 'KEDUA BELAS', 'KEDUA PULUH SATU'])
})

test('format kokurikuler bolak-balik', () => {
  const sheet = kokurikulerSheet(students, ['kreatif', 'mandiri'], (id, d) => (id === 1 && d === 'kreatif' ? 3 : 0))
  expect(parseKokurikuler(sheet, students, ['kreatif', 'mandiri']).values).toEqual(new Map([[1, { kreatif: 3 }]]))
  const typed = [sheet[0], ['', 'rohman', 'Cakap', 9], ['999', 'Siapa', 1, 1]]
  const r = parseKokurikuler(typed, students, ['kreatif', 'mandiri'])
  expect(r.values.get(2)).toEqual({ kreatif: 2 })
  expect(r.errors.length).toBe(2)
})

test('format ekstrakurikuler bolak-balik', () => {
  const sheet = ekskulSheet(students, (id) => ({ ikut: id === 2, keterangan: 'Aktif' }))
  const r = parseEkskul(sheet, students)
  expect(r.values.get(1)).toEqual({ ikut: false, keterangan: '' })
  expect(r.values.get(2)).toEqual({ ikut: true, keterangan: 'Aktif' })
  expect(() => parseEkskul([['Nama']], students)).toThrow()
})
