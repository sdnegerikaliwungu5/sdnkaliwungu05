import { describe, expect, test } from 'bun:test'
import { joinNumber, splitNumber } from './letter-number'

describe('letak nomor urut', () => {
  test('format bolak-balik tanpa berubah', () => {
    for (const f of ['{NOMOR}/421.2/SDN3', '421.2/{NOMOR}/SDN3-{TAHUN}', '421.2/SDN3/{NOMOR}', '{NOMOR}', 'a//{NOMOR}']) {
      const { text, index } = splitNumber(f)
      expect(joinNumber(text, index)).toBe(f)
    }
  })
  test('pindah letak', () => {
    const { text } = splitNumber('421.2/{NOMOR}/SDN3')
    expect([0, 1, 2].map((i) => joinNumber(text, i))).toEqual(['{NOMOR}/421.2/SDN3', '421.2/{NOMOR}/SDN3', '421.2/SDN3/{NOMOR}'])
  })
})
