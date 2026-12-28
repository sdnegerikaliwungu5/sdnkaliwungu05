/** Leger (rekap nilai rapor) satu kelas dalam bentuk Excel, A4 mendatar. */
import type ExcelJS from 'exceljs'

export interface LegerInput {
  schoolName: string
  className: string
  principal: string
  principalNip: string
  teacher: string
  teacherNip: string
  subjects: string[]
  kokurikuler: { id: number; name: string; dimensions: string[] }[]
  ekskul: { id: number; name: string }[]
  students: {
    name: string
    finals: Record<string, number | null>
    /** kunci "kegiatanId:dimensi" → 1..3 */
    capaian: Record<string, number>
    ekskul: { ekskulId: number; keterangan: string }[]
  }[]
}

// turunan biru logo Lahseko (#617CD1)
const HEAD = 'FFA9B7E6'
const STRIPE = 'FFE9EDF9'
const FOOT = 'FFC9D2F0'
const TITLE = 'FF2F3F7F'

/** singkatan kepala kolom mapel, mengikuti kebiasaan leger */
export function subjectCode(name: string): string {
  const n = name.toLowerCase()
  const known: [RegExp, string][] = [
    [/agama|budi pekerti/, 'PAPB'],
    [/pancasila/, 'PP'],
    [/bahasa indonesia/, 'BINDO'],
    [/bahasa inggris/, 'BING'],
    [/bahasa jawa/, 'BJ'],
    [/bahasa sunda/, 'BSD'],
    [/matematika/, 'MTK'],
    [/alam dan sosial|ipas/, 'IPAS'],
    [/jasmani|pjok/, 'PJOK'],
    [/^seni/, 'SB'],
  ]
  const found = known.find(([re]) => re.test(n))
  if (found) return found[1]
  const words = name.trim().split(/\s+/).filter((w) => w.toLowerCase() !== 'dan')
  return words.length > 1 ? words.map((w) => w[0]).join('').toUpperCase() : name.trim()
}

/** rata-rata capaian seluruh dimensi satu kegiatan → predikat */
function kokurikulerLabel(capaian: Record<string, number>, k: LegerInput['kokurikuler'][number]): string {
  const levels = k.dimensions.map((d) => capaian[`${k.id}:${d}`]).filter((v) => !!v)
  if (!levels.length) return ''
  return ['Berkembang', 'Cakap', 'Mahir'][Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) - 1]
}

/** deskripsi ekskul dipendekkan menjadi predikat */
function ekskulLabel(keterangan: string): string {
  const t = keterangan.trim().toLowerCase()
  if (t.startsWith('sangat aktif')) return 'Sangat aktif'
  if (t.startsWith('aktif')) return 'Aktif'
  if (t.startsWith('mulai')) return 'Mulai berkembang'
  return 'Ikut'
}

const col = (n: number): string => (n > 26 ? col(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))
const round2 = (v: number) => Math.round(v * 100) / 100

export function buildLeger(wb: ExcelJS.Workbook, input: LegerInput) {
  const ws = wb.addWorksheet('Leger', {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      // satu kelas biasa muat selembar, sehingga tanda tangan tidak terpisah
      fitToHeight: input.students.length <= 40 ? 1 : 0,
      horizontalCentered: true,
      margins: { left: 0.2, right: 0.2, top: 0.2, bottom: 0.2, header: 0.3, footer: 0.3 },
      printTitlesRow: '3:4',
    },
  })
  // mapel diurutkan menurut singkatannya
  const subjects = [...input.subjects].sort((a, b) => subjectCode(a).localeCompare(subjectCode(b)))
  const groups = [
    { title: 'Intrakurikuler', heads: subjects.map(subjectCode), width: 8 },
    { title: 'Kokurikuler', heads: input.kokurikuler.map((k) => k.name), width: 18 },
    { title: 'Ekstrakurikuler', heads: input.ekskul.map((e) => e.name), width: 15 },
  ].map((g) => ({ ...g, heads: g.heads.length ? g.heads : ['-'] }))

  const widths = [5, 33, ...groups.flatMap((g) => g.heads.map(() => g.width)), 10, 11, 7]
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w))
  const last = widths.length
  const [sumCol, avgCol, rankCol] = [last - 2, last - 1, last]

  const thin = { style: 'thin' as const, color: { argb: 'FF000000' } }
  function put(
    r: number,
    c: number,
    value: ExcelJS.CellValue,
    o: { bold?: boolean; size?: number; align?: 'left' | 'center' | 'right'; fill?: string; border?: boolean; fmt?: string; underline?: boolean; color?: string } = {}
  ) {
    const cell = ws.getCell(r, c)
    cell.value = value
    cell.font = { name: 'Calibri', size: o.size ?? 11, bold: o.bold, underline: o.underline, color: o.color ? { argb: o.color } : undefined }
    cell.alignment = { horizontal: o.align ?? 'center', vertical: 'middle', wrapText: true }
    if (o.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: o.fill } }
    if (o.border !== false) cell.border = { top: thin, left: thin, bottom: thin, right: thin }
    if (o.fmt) cell.numFmt = o.fmt
  }
  const merge = (r1: number, c1: number, r2: number, c2: number) => {
    if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2)
  }

  const title = { bold: true, border: false, color: TITLE }
  put(1, 1, `REKAP NILAI RAPOR (LEGER) KELAS ${input.className}`.toUpperCase(), { ...title, size: 14 })
  merge(1, 1, 1, last)
  put(2, 1, input.schoolName.toUpperCase(), { ...title, size: 12 })
  merge(2, 1, 2, last)
  ws.getRow(1).height = 22
  ws.getRow(2).height = 16

  const head = { bold: true, fill: HEAD }
  const fixed: [number, string][] = [[1, 'No'], [2, 'Nama Siswa'], [sumCol, 'Jumlah'], [avgCol, 'Capaian Kelas'], [rankCol, 'Rank']]
  for (const [c, label] of fixed) {
    put(3, c, label, head)
    put(4, c, label, head)
    merge(3, c, 4, c)
  }
  let at = 3
  for (const g of groups) {
    g.heads.forEach((h, i) => {
      put(3, at + i, g.title, head)
      put(4, at + i, h, head)
    })
    merge(3, at, 3, at + g.heads.length - 1)
    at += g.heads.length
  }
  ws.getRow(3).height = 20
  ws.getRow(4).height = 48

  const rows = input.students.map((s) => {
    const finals = subjects.map((n) => s.finals[n] ?? null)
    const filled = finals.filter((v): v is number => v !== null)
    const sum = filled.length ? filled.reduce((a, b) => a + b, 0) : null
    return { s, finals, sum, avg: sum === null ? null : round2(sum / filled.length) }
  })
  const first = 5
  const lastRow = first + Math.max(rows.length, 1) - 1
  const range = (c: number) => `${col(c)}${first}:${col(c)}${lastRow}`
  const subjectEnd = 2 + groups[0].heads.length

  rows.forEach((row, i) => {
    const r = first + i
    const fill = i % 2 === 0 ? STRIPE : 'FFFFFFFF'
    const marks = `C${r}:${col(subjectEnd)}${r}`
    const rank = row.avg === null ? '' : 1 + rows.filter((o) => o.avg !== null && o.avg > row.avg!).length
    const values: ExcelJS.CellValue[] = [
      ...row.finals,
      ...(input.kokurikuler.length ? input.kokurikuler.map((k) => kokurikulerLabel(row.s.capaian, k)) : ['']),
      ...(input.ekskul.length
        ? input.ekskul.map((e) => {
            const own = row.s.ekskul.find((x) => x.ekskulId === e.id)
            return own ? ekskulLabel(own.keterangan) : ''
          })
        : ['']),
    ]
    // kelas tanpa mapel tetap punya satu kolom kosong
    while (values.length < sumCol - 3) values.unshift('')
    put(r, 1, i + 1, { fill })
    put(r, 2, row.s.name, { fill, align: 'left' })
    values.forEach((v, j) => put(r, 3 + j, v, { fill, fmt: 3 + j <= subjectEnd ? '0.00' : undefined }))
    put(r, sumCol, { formula: `IF(COUNT(${marks})=0,"",SUM(${marks}))`, result: row.sum ?? '' }, { fill, fmt: '0.00' })
    put(r, avgCol, { formula: `IF(COUNT(${marks})=0,"",ROUND(AVERAGE(${marks}),2))`, result: row.avg ?? '' }, { fill, fmt: '0.00' })
    put(r, rankCol, { formula: `IF(${col(avgCol)}${r}="","",RANK(${col(avgCol)}${r},${range(avgCol)}))`, result: rank }, { fill, fmt: '0' })
    ws.getRow(r).height = 18
  })

  const foot = lastRow + 1
  put(foot, 1, '', { fill: FOOT })
  put(foot, 2, 'RATA-RATA', { fill: FOOT, bold: true, align: 'right' })
  for (let c = 3; c <= last; c++) {
    const numeric = c <= subjectEnd || c === sumCol || c === avgCol
    const nums = numeric
      ? rows.map((r) => (c === sumCol ? r.sum : c === avgCol ? r.avg : r.finals[c - 3])).filter((v): v is number => typeof v === 'number')
      : []
    put(
      foot,
      c,
      numeric
        ? { formula: `IF(COUNT(${range(c)})=0,"",AVERAGE(${range(c)}))`, result: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : '' }
        : '',
      { fill: FOOT, bold: true, fmt: '0.00' }
    )
  }

  // tanda tangan
  const signFrom = Math.max(3, last - 4)
  const sign = (offset: number, left: string, right: string, o: { bold?: boolean; underline?: boolean } = {}) => {
    const r = foot + offset
    for (const [c1, c2, text] of [[2, Math.min(6, signFrom - 1), left], [signFrom, last, right]] as const) {
      if (!text) continue
      put(r, c1, text, { ...o, border: false })
      merge(r, c1, r, Math.max(c1, c2))
    }
  }
  sign(2, 'Mengetahui,', '')
  sign(3, 'Kepala Sekolah', `Wali Kelas ${input.className}`)
  sign(7, input.principal || '................................', input.teacher || '................................', { bold: true, underline: true })
  sign(8, `NIP. ${input.principalNip || '-'}`, `NIP. ${input.teacherNip || '-'}`)
}

export async function downloadLeger(input: LegerInput, filename: string) {
  const Excel = (await import('exceljs')).default
  const wb = new Excel.Workbook()
  buildLeger(wb, input)
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
