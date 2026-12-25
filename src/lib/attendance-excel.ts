import ExcelJS from 'exceljs'
import { type DayInfo } from '@/lib/attendance-days'

/**
 * Pembangun file Excel daftar hadir Lahseko — mengikuti format buku guru:
 *
 * 1. Sheet "Bulanan"            — DAFTAR HADIR MURID (kolom tanggal 01..31,
 *                                 H/S/I/A, libur ditandai merah + keterangan)
 * 2. Sheet "Persentase Bulanan" — rekap H/S/I/A + persentase (N hari belajar)
 * 3. Sheet "Persentase Semester"— rekap satu semester penuh
 */

export const MONTH_LABEL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

export interface AttendanceExcelStudent {
  name: string
  gender: string
  /** tanggal ISO → kode H | S | I | A */
  cells: Map<string, string>
}

export interface ExcelSchoolInfo {
  name: string // nama sekolah utk kop
  academicYear: string // "2026/2027"
  principal: string | null
}

export interface ExcelHomeroomInfo {
  name: string | null
  nip: string | null
}

/* ---------------- style helpers ---------------- */

const C = {
  redFill: 'FFFFF0F0', // merah muda — hari libur
  redFont: 'FF9C3636',
  grayFill: 'FFF5F5F5', // abu — kepala kolom tanggal
  headFill: 'FFE8F0FE', // biru muda — kolom S/I/H/JLH
  border: 'FFD6D6D6',
}

const thin = { style: 'thin' as const, color: { argb: C.border } }
const BORDER = { top: thin, left: thin, bottom: thin, right: thin }

function redFill(): ExcelJS.Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb: C.redFill } }
}
function grayFill(): ExcelJS.Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb: C.grayFill } }
}
function headFill(): ExcelJS.Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb: C.headFill } }
}

/** terapkan border tipis pada satu sel */
function box(cell: ExcelJS.Cell) {
  cell.border = BORDER
}

/** terapkan border pada rentang sel (mendukung merge) */
function boxRange(ws: ExcelJS.Worksheet, r1: number, c1: number, r2: number, c2: number) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) box(ws.getCell(r, c))
  }
}

/** blok tanda tangan: kepala sekolah (kiri) + wali kelas (kanan) */
function addSignature(
  ws: ExcelJS.Worksheet,
  startRow: number,
  leftEnd: number, // kolom akhir blok kiri
  totalCols: number,
  school: ExcelSchoolInfo,
  homeroom: ExcelHomeroomInfo | null
) {
  const r = startRow
  const put = (row: number, col: number, text: string, bold = false) => {
    const cell = ws.getCell(row, col)
    cell.value = text
    cell.font = { bold, size: 11 }
    cell.alignment = { horizontal: 'center' }
    return cell
  }
  const left = 1
  const right = leftEnd + 1

  ws.mergeCells(r, left, r, leftEnd)
  put(r, left, 'Mengetahui,')
  ws.mergeCells(r + 1, left, r + 1, leftEnd)
  put(r + 1, left, 'Kepala')
  ws.mergeCells(r + 2, left, r + 2, leftEnd)
  put(r + 2, left, school.name)

  if (right <= totalCols) {
    ws.mergeCells(r + 2, right, r + 2, totalCols)
    put(r + 2, right, 'Wali Kelas')
  }

  const nameRow = r + 7
  ws.mergeCells(nameRow, left, nameRow, leftEnd)
  put(nameRow, left, school.principal || '................................', true)
  ws.mergeCells(nameRow + 1, left, nameRow + 1, leftEnd)
  put(nameRow + 1, left, 'NIP -')

  if (right <= totalCols) {
    ws.mergeCells(nameRow, right, nameRow, totalCols)
    put(nameRow, right, homeroom?.name || '................................', true)
    ws.mergeCells(nameRow + 1, right, nameRow + 1, totalCols)
    put(nameRow + 1, right, homeroom?.nip ? `NIP ${homeroom.nip}` : 'NIP -')
  }
}

/* ---------------- sheet 1: Bulanan ---------------- */

export interface BulananSheetInput {
  month: string // YYYY-MM
  dayInfos: DayInfo[]
  students: AttendanceExcelStudent[]
  school: ExcelSchoolInfo
  homeroom: ExcelHomeroomInfo | null
  className: string // identitas kelas di file — dibaca saat import
}

function addBulananSheet(wb: ExcelJS.Workbook, input: BulananSheetInput, withMarks: boolean) {
  const { month, dayInfos, students, school, homeroom } = input
  const [y, m] = month.split('-').map(Number)
  const lastDay = dayInfos.length
  const totalCols = 3 + lastDay + 4 // NO, NAMA, L/P + tanggal + S, I, H, JLH
  const dayCol = (d: number) => 3 + d
  const sumCol = (i: number) => 3 + lastDay + i + 1 // 1..4 → S, I, H, JLH

  const ws = wb.addWorksheet('Bulanan', {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.1, footer: 0.1 },
    },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 7 }],
  })

  /* lebar kolom */
  ws.getColumn(1).width = 5
  ws.getColumn(2).width = 40
  ws.getColumn(3).width = 6
  for (let d = 1; d <= lastDay; d++) ws.getColumn(dayCol(d)).width = 4
  for (let i = 1; i <= 4; i++) ws.getColumn(sumCol(i)).width = 6

  /* judul */
  const title = (row: number, text: string, size: number, bold = true) => {
    ws.mergeCells(row, 1, row, totalCols)
    const cell = ws.getCell(row, 1)
    cell.value = text
    cell.font = { bold, size }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
  }
  title(1, 'DAFTAR HADIR MURID', 14)
  title(2, school.name, 12)
  title(3, `TAHUN AJARAN ${school.academicYear}`, 11, false)
  title(4, `KELAS : ${input.className}`, 11)
  title(5, `BULAN ${MONTH_LABEL[m - 1]?.toUpperCase() ?? month} ${y}`, 12)

  /* kepala tabel */
  const mergeV = (r1: number, c: number, text: string, fill?: ExcelJS.Fill) => {
    ws.mergeCells(r1, c, r1 + 1, c)
    const cell = ws.getCell(r1, c)
    cell.value = text
    cell.font = { bold: true, size: 10 }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    if (fill) cell.fill = fill
  }
  mergeV(6, 1, 'NO')
  mergeV(6, 2, 'NAMA SISWA')
  mergeV(6, 3, 'L/P')
  ws.mergeCells(6, 4, 6, dayCol(lastDay))
  const tgl = ws.getCell(6, 4)
  tgl.value = 'TANGGAL'
  tgl.font = { bold: true, size: 10 }
  tgl.alignment = { horizontal: 'center', vertical: 'middle' }
  boxRange(ws, 6, 4, 6, dayCol(lastDay))

  mergeV(6, sumCol(1), 'S', headFill())
  mergeV(6, sumCol(2), 'I', headFill())
  mergeV(6, sumCol(3), 'H', headFill())
  mergeV(6, sumCol(4), 'JLH', headFill())

  /* baris nomor tanggal — merah untuk hari libur */
  for (let d = 1; d <= lastDay; d++) {
    const info = dayInfos[d - 1]
    const cell = ws.getCell(7, dayCol(d))
    cell.value = String(d).padStart(2, '0')
    cell.font = { bold: true, size: 8, color: info?.effective ? undefined : { argb: C.redFont } }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    cell.fill = info?.effective ? grayFill() : redFill()
    box(cell)
  }
  boxRange(ws, 6, 1, 7, 3)

  /* baris siswa */
  const dataStart = 8
  students.forEach((s, i) => {
    const row = dataStart + i
    const cNo = ws.getCell(row, 1)
    cNo.value = i + 1
    cNo.alignment = { horizontal: 'center' }
    cNo.font = { size: 10 }

    const cName = ws.getCell(row, 2)
    cName.value = s.name
    cName.font = { size: 10 }

    const cGender = ws.getCell(row, 3)
    cGender.value = s.gender || '-'
    cGender.alignment = { horizontal: 'center' }
    cGender.font = { size: 10 }

    let H = 0, S = 0, I = 0, A = 0
    for (let d = 1; d <= lastDay; d++) {
      const info = dayInfos[d - 1]
      const cell = ws.getCell(row, dayCol(d))
      cell.alignment = { horizontal: 'center', vertical: 'middle' }
      cell.font = { size: 9, bold: true }
      if (!info?.effective) {
        cell.fill = redFill()
        /* keterangan hari libur nasional pada baris siswa pertama */
        if (i === 0 && info?.holidayName) {
          cell.value = info.holidayName
          cell.font = { size: 7, italic: true, color: { argb: C.redFont } }
          cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
        }
      } else if (withMarks) {
        const code = s.cells.get(info.date)
        if (code) {
          cell.value = code
          if (code === 'S') cell.font = { size: 9, bold: true, color: { argb: 'FFB45309' } }
          else if (code === 'I') cell.font = { size: 9, bold: true, color: { argb: 'FF0369A1' } }
          else if (code === 'A') cell.font = { size: 9, bold: true, color: { argb: 'FFBE123C' } }
          else cell.font = { size: 9, bold: true, color: { argb: 'FF047857' } }
          if (code === 'H') H++
          else if (code === 'S') S++
          else if (code === 'I') I++
          else A++
        }
      }
      box(cell)
    }

    if (withMarks) {
      const sums = [S, I, H, S + I + H + A]
      for (let k = 0; k < 4; k++) {
        const cell = ws.getCell(row, sumCol(k + 1))
        cell.value = sums[k]
        cell.alignment = { horizontal: 'center' }
        cell.font = { size: 10, bold: k === 3 }
      }
    }
    boxRange(ws, row, 1, row, totalCols)
  })

  boxRange(ws, 6, sumCol(1), 7, sumCol(4))

  /* tanda tangan */
  const dataEnd = dataStart + Math.max(students.length, 1) - 1
  addSignature(ws, dataEnd + 2, Math.floor(totalCols / 2), totalCols, school, homeroom)

  return ws
}

/* ---------------- sheet persentase ---------------- */

export interface PersentaseRow {
  name: string
  hadir: number
  sakit: number
  izin: number
  alpha: number
}

function addPersentaseSheet(
  wb: ExcelJS.Workbook,
  opts: {
    sheetName: string
    title5: string // "PERSENTASE BULAN AGUSTUS 2026"
    subtitle: string // "(19 hari belajar)"
    rows: PersentaseRow[]
    hariBelajar: number
    school: ExcelSchoolInfo
    homeroom: ExcelHomeroomInfo | null
  }
) {
  const ws = wb.addWorksheet(opts.sheetName, {
    pageSetup: { orientation: 'portrait', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })

  ws.getColumn(1).width = 5
  ws.getColumn(2).width = 40
  for (let c = 3; c <= 6; c++) ws.getColumn(c).width = 8
  ws.getColumn(7).width = 14

  const title = (row: number, text: string, size: number, bold = true) => {
    ws.mergeCells(row, 1, row, 7)
    const cell = ws.getCell(row, 1)
    cell.value = text
    cell.font = { bold, size }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
  }
  title(1, 'REKAP PERSENTASE KEHADIRAN', 14)
  title(2, opts.school.name, 12)
  title(3, `TAHUN AJARAN ${opts.school.academicYear}`, 11, false)
  title(5, opts.title5, 12)
  title(6, opts.subtitle, 11, false)

  /* kepala tabel baris 8 */
  const heads = ['NO', 'NAMA SISWA', 'H', 'S', 'I', 'A', 'PERSENTASE']
  heads.forEach((h, i) => {
    const cell = ws.getCell(8, i + 1)
    cell.value = h
    cell.font = { bold: true, size: 10 }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    cell.fill = grayFill()
    box(cell)
  })

  opts.rows.forEach((s, i) => {
    const row = 9 + i
    const put = (col: number, val: ExcelJS.CellValue, align: Partial<ExcelJS.Alignment>) => {
      const cell = ws.getCell(row, col)
      cell.value = val
      cell.alignment = align
      cell.font = { size: 10 }
      box(cell)
    }
    put(1, i + 1, { horizontal: 'center' })
    put(2, s.name, { horizontal: 'left' })
    put(3, s.hadir, { horizontal: 'center' })
    put(4, s.sakit, { horizontal: 'center' })
    put(5, s.izin, { horizontal: 'center' })
    put(6, s.alpha, { horizontal: 'center' })
    const pct = opts.hariBelajar > 0 ? Math.round((s.hadir / opts.hariBelajar) * 100) : 0
    put(7, `${pct}%`, { horizontal: 'center' })
  })

  const dataEnd = 8 + Math.max(opts.rows.length, 1)
  addSignature(ws, dataEnd + 3, 3, 7, opts.school, opts.homeroom)

  return ws
}

/* ---------------- sheet petunjuk (template) ---------------- */

function addPetunjukSheet(wb: ExcelJS.Workbook, className: string, month: string) {
  const ws = wb.addWorksheet('Petunjuk')
  ws.getColumn(1).width = 6
  ws.getColumn(2).width = 95

  const lines: [string, string][] = [
    ['', 'PETUNJUK PENGISIAN DAFTAR HADIR'],
    ['', `Kelas ${className} · ${month}`],
    ['1', 'Isi kode H (hadir), S (sakit), I (izin), atau A (tanpa keterangan) pada kolom tanggal HARI EFEKTIF saja.'],
    ['2', 'Kolom BERWARNA MERAH adalah hari libur / bukan hari masuk sekolah — biarkan kosong.'],
    ['3', 'Hari libur nasional otomatis diberi keterangan pada baris siswa pertama (mis. "Kemerdekaan RI") — jangan dihapus agar ikut tersimpan ke pengaturan libur saat import.'],
    ['4', 'Nama siswa sudah terisi otomatis dari daftar kelas — jangan mengubah kolom NAMA SISWA dan L/P.'],
    ['5', 'Kolom S / I / H / JLH boleh dikosongkan — dihitung otomatis pada hasil export.'],
    ['6', 'Setelah selesai mengisi, simpan file lalu unggah di menu Absensi → Import Daftar Hadir.'],
    ['7', 'Jangan mengubah baris KELAS dan BULAN di bagian atas — file otomatis masuk ke kelas & bulan tersebut saat di-import.'],
  ]
  lines.forEach(([a, b], i) => {
    const ca = ws.getCell(i + 1, 1)
    ca.value = a || null
    const cb = ws.getCell(i + 1, 2)
    cb.value = b
    cb.font = { bold: i === 0, size: i === 0 ? 13 : 10 }
    if (i === 0) cb.alignment = { horizontal: 'left' }
  })
  return ws
}

/* ---------------- workbook builders ---------------- */

/** Template import: siswa terisi, kolom libur merah + keterangan, tanpa nilai. */
export function buildTemplateWorkbook(
  input: BulananSheetInput
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Lahseko'
  addBulananSheet(wb, input, false)
  addPetunjukSheet(wb, input.className, input.month)
  return wb
}

/** Hasil export: 3 sheet (Bulanan + Persentase Bulanan + Persentase Semester). */
export function buildExportWorkbook(
  input: BulananSheetInput,
  semester: {
    from: string
    to: string
    label: string
    hariBelajar: number
    rows: PersentaseRow[]
  }
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Lahseko'
  addBulananSheet(wb, input, true)

  const [y, m] = input.month.split('-').map(Number)
  const monthRows: PersentaseRow[] = input.students.map((s) => {
    let hadir = 0, sakit = 0, izin = 0, alpha = 0
    for (const code of s.cells.values()) {
      if (code === 'H') hadir++
      else if (code === 'S') sakit++
      else if (code === 'I') izin++
      else alpha++
    }
    return { name: s.name, hadir, sakit, izin, alpha }
  })
  const hariBulan = input.dayInfos.filter((d) => d.effective).length

  addPersentaseSheet(wb, {
    sheetName: 'Persentase Bulanan',
    title5: `PERSENTASE BULAN ${(MONTH_LABEL[m - 1] ?? '').toUpperCase()} ${y}`,
    subtitle: `(${hariBulan} hari belajar)`,
    rows: monthRows,
    hariBelajar: hariBulan,
    school: input.school,
    homeroom: input.homeroom,
  })

  addPersentaseSheet(wb, {
    sheetName: 'Persentase Semester',
    title5: 'PERSENTASE SEMESTER',
    subtitle: `(${semester.from} s.d. ${semester.to}, ${semester.hariBelajar} hari belajar)`,
    rows: semester.rows,
    hariBelajar: semester.hariBelajar,
    school: input.school,
    homeroom: input.homeroom,
  })

  return wb
}

/** Serialisasi workbook → Buffer xlsx. */
export async function workbookToBuffer(wb: ExcelJS.Workbook): Promise<Buffer> {
  const data = await wb.xlsx.writeBuffer()
  return Buffer.from(data)
}
