import { describe, expect, test } from 'bun:test'
import * as XLSX from 'xlsx'
import { matchTp, parseScore, parseSheet, sheetName, sheetRows } from './grade-sheet'

const input = {
  className: '2A', subjectName: 'Matematika', semester: '2', academicYear: '2026/2027',
  tpTitles: ['Menjumlah', 'Mengurang'],
  students: [{ nis: '0012', name: 'Siswa A', tp: [80, null], sts: 75, sas: null }],
}
const roundTrip = (rows: unknown[][]) => {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'x')
  const read = XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' })
  return XLSX.utils.sheet_to_json<unknown[]>(read.Sheets.x, { header: 1, blankrows: false, defval: null })
}

describe('format nilai', () => {
  test('identitas, kolom TP, dan nilai terbaca kembali dari xlsx', () => {
    const parsed = parseSheet(roundTrip(sheetRows(input, false)))!
    expect([parsed.className, parsed.subjectName, parsed.semester, parsed.academicYear]).toEqual(['2A', 'Matematika', '2', '2026/2027'])
    expect(parsed.columns.map((c) => [c.kind, c.number, c.title])).toEqual([['tp', 1, 'Menjumlah'], ['tp', 2, 'Mengurang'], ['sts', 0, ''], ['sas', 0, '']])
    expect(parsed.rows[0].nis).toBe('0012')
    expect(parsed.columns.map((c) => parseScore(parsed.rows[0].cells[c.index]))).toEqual([80, null, 75, null])
  })
  test('lembar tanpa identitas ditolak', () => {
    expect(parseSheet([['NIS', 'Nama Siswa', 'TP 1'], ['1', 'A', 90]])).toBeNull()
  })
  test('TP dicocokkan lewat judul bila urutannya berubah', () => {
    const tps = [{ id: 2, title: 'Mengurang' }, { id: 1, title: 'Menjumlah' }]
    expect(matchTp(tps, { number: 1, title: 'Menjumlah' })?.id).toBe(1)
    expect(matchTp(tps, { number: 1, title: 'Sudah diganti' })).toBeUndefined()
  })
  test('nama lembar unik dan sah', () => {
    const used = new Set<string>()
    expect(sheetName('IPA/IPS', used)).toBe('IPA IPS')
    expect(sheetName('IPA IPS', used)).toBe('IPA IPS 2')
  })
})
