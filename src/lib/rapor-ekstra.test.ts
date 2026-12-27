import { describe, expect, test } from 'bun:test'
import { describeKokurikuler, parseDimensions } from './rapor-ekstra'

describe('deskripsi kokurikuler', () => {
  test('mengelompokkan capaian, tanpa angka', () => {
    const text = describeKokurikuler('AISYAH NUR JIHAN', [
      { kegiatan: 'Pasar Karya', dimension: 'kreatif', level: 3 },
      { kegiatan: 'Pasar Karya', dimension: 'kolaborasi', level: 3 },
      { kegiatan: 'Kebun Sekolah', dimension: 'mandiri', level: 1 },
    ])
    expect(text).toStartWith('Ananda Aisyah sudah mahir dalam kreativitas dan kolaborasi melalui kegiatan Pasar Karya.')
    expect(text).toContain('sedang berkembang dalam kemandirian melalui kegiatan Kebun Sekolah')
    expect(text).not.toMatch(/\d/)
  })

  test('kosong bila belum ada capaian; dimensi tidak dikenal dibuang', () => {
    expect(describeKokurikuler('Budi', [])).toBe('')
    expect(parseDimensions('["kreatif","x","iman"]')).toEqual(['iman', 'kreatif'])
  })
})
