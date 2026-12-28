/**
 * Excel I/O untuk Buku Induk (klien) — SheetJS.
 * - Template import siswa (berisi data terkini) & nilai (mapel TA berjalan, bisa diedit).
 * - Parsing file import: header dipetakan fleksibel (case-insensitive).
 * - Export Excel: data siswa per status + rekap Buku Induk Lengkap.
 */
import * as XLSX from 'xlsx'
import { downloadStyled } from '@/lib/excel-style'
import type { BukuStudent, ExportData } from '@/components/buku-induk/types'

/* ---------- util ---------- */

/** 'Tahun Lulus' → 'tahunlulus' */
function norm(h: unknown): string {
  return String(h ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function fmtDateDisplay(v: unknown): string {
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${String(v.getDate()).padStart(2, '0')}/${String(v.getMonth() + 1).padStart(2, '0')}/${v.getFullYear()}`
  }
  return v === null || v === undefined ? '' : String(v)
}

/** '2013-05-16' → '16/05/2013' */
function isoToDisplay(iso: string | null | undefined): string {
  if (!iso) return ''
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

function autoWidth(rows: unknown[][], headers: string[]): { wch: number }[] {
  return headers.map((h, i) => {
    const maxLen = Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length))
    return { wch: Math.min(38, Math.max(10, maxLen + 2)) }
  })
}

function sheetFrom(headers: string[], rows: unknown[][]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  ws['!cols'] = autoWidth(rows, headers)
  return ws
}

export async function downloadWorkbook(wb: XLSX.WorkBook, filename: string) {
  await downloadStyled(wb, filename)
}

/* ---------- kolom template siswa ---------- */

export const STUDENT_COLUMNS = [
  { header: 'NIS', key: 'nis' },
  { header: 'NISN', key: 'nisn' },
  { header: 'Nama Lengkap', key: 'name' },
  { header: 'Jenis Kelamin', key: 'gender' },
  { header: 'Tempat Lahir', key: 'birthPlace' },
  { header: 'Tanggal Lahir', key: 'birthDate' },
  { header: 'Agama', key: 'religion' },
  { header: 'Kewarganegaraan', key: 'nationality' },
  { header: 'Jumlah Saudara', key: 'siblings' },
  { header: 'Kelas', key: 'classroom' },
  { header: 'Alamat', key: 'address' },
  { header: 'Nama Ayah', key: 'fatherName' },
  { header: 'Pendidikan Ayah', key: 'fatherEducation' },
  { header: 'Alamat Ayah', key: 'fatherAddress' },
  { header: 'Nama Ibu', key: 'motherName' },
  { header: 'Pendidikan Ibu', key: 'motherEducation' },
  { header: 'Alamat Ibu', key: 'motherAddress' },
  { header: 'Nama Wali', key: 'guardianName' },
  { header: 'Hubungan Wali', key: 'guardianRelation' },
  { header: 'Pendidikan Wali', key: 'guardianEducation' },
  { header: 'Pekerjaan Wali', key: 'guardianJob' },
  { header: 'Telepon Orang Tua', key: 'parentPhone' },
  { header: 'Status', key: 'status' },
  { header: 'Tahun Lulus', key: 'graduateYear' },
  { header: 'Sekolah Lanjutan', key: 'nextSchool' },
  { header: 'Tahun Mutasi', key: 'transferYear' },
  { header: 'Sekolah Tujuan', key: 'transferSchool' },
] as const

const STUDENT_HEADER_MAP: Record<string, string> = {
  nis: 'nis',
  nisn: 'nisn',
  namalengkap: 'name',
  nama: 'name',
  namasiswa: 'name',
  jeniskelamin: 'gender',
  jk: 'gender',
  lp: 'gender',
  tempatlahir: 'birthPlace',
  tanggallahir: 'birthDate',
  tgllahir: 'birthDate',
  kelas: 'classroom',
  alamat: 'address',
  namaayah: 'fatherName',
  ayah: 'fatherName',
  namaibu: 'motherName',
  ibu: 'motherName',
  namawali: 'guardianName',
  wali: 'guardianName',
  telepon: 'parentPhone',
  notelepon: 'parentPhone',
  teleponorangtua: 'parentPhone',
  telp: 'parentPhone',
  nohp: 'parentPhone',
  hp: 'parentPhone',
  status: 'status',
  statussiswa: 'status',
  tahunlulus: 'graduateYear',
  sekolahlanjutan: 'nextSchool',
  tahunmutasi: 'transferYear',
  sekolahtujuan: 'transferSchool',
  // kolom formulir Buku Induk
  agama: 'religion',
  kewarganegaraan: 'nationality',
  jumlahsaudara: 'siblings',
  pendidikanayah: 'fatherEducation',
  pendidikanterakhirayah: 'fatherEducation',
  alamatayah: 'fatherAddress',
  pendidikanibu: 'motherEducation',
  pendidikanterakhiribu: 'motherEducation',
  alamatibu: 'motherAddress',
  hubunganwali: 'guardianRelation',
  hubungankeluarga: 'guardianRelation',
  pendidikanwali: 'guardianEducation',
  pendidikanterakhirwali: 'guardianEducation',
  pekerjaanwali: 'guardianJob',
}

/* ---------- template & export siswa ---------- */

/** Template import siswa — berisi data siswa terkini agar bisa diedit lalu diimpor ulang */
export function buildStudentsTemplate(students: BukuStudent[]): XLSX.WorkBook {
  const headers = STUDENT_COLUMNS.map((c) => c.header)
  const rows = students.map((s) =>
    STUDENT_COLUMNS.map((c) => {
      const v = (s as unknown as Record<string, unknown>)[c.key]
      if (c.key === 'birthDate') return isoToDisplay(s.birthDate)
      if (c.key === 'classroom') return s.classroom?.name ?? ''
      return v === null || v === undefined ? '' : String(v)
    })
  )
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFrom(headers, rows), 'Data Siswa')
  // sheet petunjuk
  const guide = [
    ['PETUNJUK IMPORT DATA SISWA — BUKU INDUK'],
    [],
    ['1', 'Siswa dicocokkan lewat NIS (atau Nama bila NIS kosong). Yang belum ada otomatis ditambahkan; cukup isi Nama.'],
    ['2', 'Kolom yang dikosongkan TIDAK mengubah data lama (nilai lama dipertahankan).'],
    ['3', 'Pembaruan bisa parsial — cukup isi NIS + kolom yang ingin diubah.'],
    ['4', 'Siswa berstatus Lulus boleh tanpa kelas. Jika Status diisi "Lulus", Tahun Lulus boleh diisi.'],
    ['5', 'Jenis Kelamin: L / P. Status: Aktif / Lulus / Mutasi.'],
    ['6', 'Tanggal Lahir menerima format 16/05/2013, 2013-05-16, 16 Mei 2013, atau tanggal Excel.'],
    ['7', 'Hapus baris siswa lain bila hanya ingin mengimpor sebagian.'],
  ]
  const gws = XLSX.utils.aoa_to_sheet(guide)
  gws['!cols'] = [{ wch: 6 }, { wch: 90 }]
  XLSX.utils.book_append_sheet(wb, gws, 'Petunjuk')
  return wb
}

/** Export data siswa per status (lulus menyertakan tahun lulus & sekolah lanjutan) */
export function buildStudentsExport(students: BukuStudent[]): XLSX.WorkBook {
  const headers = STUDENT_COLUMNS.map((c) => c.header)
  const rows = students.map((s) =>
    STUDENT_COLUMNS.map((c) => {
      if (c.key === 'birthDate') return isoToDisplay(s.birthDate)
      if (c.key === 'classroom') return s.classroom?.name ?? ''
      const v = (s as unknown as Record<string, unknown>)[c.key]
      return v === null || v === undefined ? '' : String(v)
    })
  )
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFrom(headers, rows), 'Data Siswa')
  return wb
}

/* ---------- parsing import siswa ---------- */

export interface ParsedStudentImport {
  rows: Record<string, unknown>[]
  headers: string[]
  missingColumns: string[]
  sheetName: string
}

/** Baca file import siswa → baris dengan key kanonik (nilai mentah, validasi di server) */
export async function parseStudentImport(file: File): Promise<ParsedStudentImport> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', cellDates: true })
  const sheetName = wb.SheetNames.find((n) => norm(n).includes('datasiswa')) ?? wb.SheetNames[0]
  const sheet = wb.Sheets[sheetName]
  if (!sheet) throw new Error('Sheet tidak ditemukan di dalam file')

  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: null })
  if (!grid.length) throw new Error('Sheet kosong — tidak ada data yang bisa dibaca')

  // cari baris header: mengandung kolom NIS atau Nama
  const headerIdx = grid.findIndex(
    (row) => Array.isArray(row) && row.some((c) => ['nis', 'name'].includes(STUDENT_HEADER_MAP[norm(c)] ?? ''))
  )
  if (headerIdx === -1) {
    throw new Error('Kolom "NIS" atau "Nama" tidak ditemukan. Gunakan template dari tombol Unduh Template.')
  }
  const headerRow = grid[headerIdx].map((c) => String(c ?? '').trim())
  const colKey: (string | null)[] = headerRow.map((h) => STUDENT_HEADER_MAP[norm(h)] ?? null)

  const rows: Record<string, unknown>[] = []
  for (let i = headerIdx + 1; i < grid.length; i++) {
    const row = grid[i]
    if (!Array.isArray(row)) continue
    const obj: Record<string, unknown> = {}
    let hasValue = false
    row.forEach((cell, idx) => {
      const key = colKey[idx]
      if (!key) return
      if (cell !== null && cell !== undefined && String(cell).trim() !== '') hasValue = true
      obj[key] = cell
    })
    if (hasValue) rows.push(obj)
  }

  const unmapped = headerRow.filter((h, idx) => h && !colKey[idx])
  return { rows, headers: headerRow.filter(Boolean), missingColumns: unmapped, sheetName }
}

/* ---------- template & parsing nilai ---------- */

export const GRADES_FIXED_HEADERS = ['NIS', 'Nama', 'Kelas', 'Semester', 'Tahun Pelajaran'] as const
export const GRADES_ATT_HEADERS = ['Sakit', 'Izin', 'Tanpa Keterangan'] as const

/** Template import nilai — kolom mapel dari daftar yang bisa diedit pengguna */
export function buildGradesTemplate(
  subjects: string[],
  prefill?: { nis: string; name: string; classLevel: number; semester: number; academicYear: string }[]
): XLSX.WorkBook {
  const headers = [...GRADES_FIXED_HEADERS, ...subjects, ...GRADES_ATT_HEADERS]
  const rows: unknown[][] = (prefill ?? []).map((p) => [
    p.nis,
    p.name,
    p.classLevel,
    p.semester,
    p.academicYear,
    ...subjects.map(() => ''),
    '',
    '',
    '',
  ])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFrom(headers, rows), 'Nilai')
  const guide = [
    ['PETUNJUK IMPORT NILAI — BUKU INDUK'],
    [],
    ['1', 'Siswa dicocokkan lewat NIS. Nilai tersimpan per kombinasi siswa + kelas + semester + tahun pelajaran.'],
    ['2', 'Sel nilai kosong TIDAK menghapus nilai lama.'],
    ['3', 'Nilai harus angka 0–100. Baris dengan nilai di luar rentang akan ditolak beserta alasannya.'],
    ['4', 'Kolom Sakit / Izin / Tanpa Keterangan sifatnya opsional (rekap kehadiran per semester).'],
    ['5', 'Tahun Pelajaran boleh dikosongkan → otomatis memakai TA berjalan. Contoh: 2024/2025.'],
    ['6', 'Nama mapel di luar daftar akan dibuat otomatis (mapel khusus diperbolehkan).'],
  ]
  const gws = XLSX.utils.aoa_to_sheet(guide)
  gws['!cols'] = [{ wch: 6 }, { wch: 90 }]
  XLSX.utils.book_append_sheet(wb, gws, 'Petunjuk')
  return wb
}

export interface ParsedGradesImport {
  rows: {
    nis: unknown
    name: unknown
    classLevel: unknown
    semester: unknown
    academicYear: unknown
    scores: Record<string, unknown>
    sick: unknown
    permit: unknown
    absent: unknown
  }[]
  subjects: string[]
  headers: string[]
}

const GRADES_FIXED_MAP: Record<string, string> = {
  nis: 'nis',
  nama: 'name',
  namasiswa: 'name',
  kelas: 'classLevel',
  semester: 'semester',
  smt: 'semester',
  tahunpelajaran: 'academicYear',
  ta: 'academicYear',
  sakit: 'sick',
  izin: 'permit',
  tanpaketerangan: 'absent',
  alpha: 'absent',
  alpa: 'absent',
  tk: 'absent',
}

/** Baca file import nilai → baris { nis, kelas, semester, TA, scores per mapel, kehadiran } */
export async function parseGradesImport(file: File): Promise<ParsedGradesImport> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', cellDates: true })
  const sheetName = wb.SheetNames.find((n) => norm(n).includes('nilai')) ?? wb.SheetNames[0]
  const sheet = wb.Sheets[sheetName]
  if (!sheet) throw new Error('Sheet tidak ditemukan di dalam file')

  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: null })
  if (!grid.length) throw new Error('Sheet kosong — tidak ada data yang bisa dibaca')

  const headerIdx = grid.findIndex(
    (row) => Array.isArray(row) && row.some((c) => norm(c) === 'nis') && row.some((c) => ['kelas', 'semester'].includes(norm(c)))
  )
  if (headerIdx === -1) {
    throw new Error('Kolom "NIS", "Kelas", dan "Semester" tidak ditemukan. Gunakan template dari tombol Unduh Template.')
  }

  const headerRow = grid[headerIdx].map((c) => String(c ?? '').trim())
  const fixedKeys = headerRow.map((h) => GRADES_FIXED_MAP[norm(h)] ?? null)
  const subjects: string[] = []
  headerRow.forEach((h, idx) => {
    if (h && !fixedKeys[idx]) subjects.push(h)
  })

  const rows: ParsedGradesImport['rows'] = []
  for (let i = headerIdx + 1; i < grid.length; i++) {
    const row = grid[i]
    if (!Array.isArray(row)) continue
    const obj: ParsedGradesImport['rows'][number] = {
      nis: null,
      name: null,
      classLevel: null,
      semester: null,
      academicYear: null,
      scores: {},
      sick: null,
      permit: null,
      absent: null,
    }
    let subjectCells = 0
    row.forEach((cell, idx) => {
      const key = fixedKeys[idx]
      const filled = cell !== null && cell !== undefined && String(cell).trim() !== ''
      if (key) {
        ;(obj as unknown as Record<string, unknown>)[key] = cell
      } else if (headerRow[idx]) {
        obj.scores[headerRow[idx]] = cell
        if (filled) subjectCells++
      }
    })
    const nisFilled = obj.nis !== null && String(obj.nis).trim() !== ''
    if (nisFilled || String(obj.name ?? '').trim() !== '' && subjectCells > 0 || subjectCells > 0 || String(obj.sick ?? '').trim() !== '') rows.push(obj)
  }

  return { rows, subjects, headers: headerRow.filter(Boolean) }
}

/* ---------- rekap Buku Induk Lengkap (Excel) ---------- */

/** Rekap satu baris per siswa — BUKAN tata letak halaman PDF per siswa */
export function buildBukuIndukRecap(data: ExportData): XLSX.WorkBook {
  const headers = [
    'NIS', 'NISN', 'Nama Lengkap', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'Kelas Terakhir',
    'Alamat', 'Nama Ayah', 'Nama Ibu', 'Nama Wali', 'Telepon',
    'Status', 'Tahun Lulus', 'Sekolah Lanjutan', 'Tahun Mutasi', 'Sekolah Tujuan',
  ]
  const rows = data.students.map((s) => [
    s.nis,
    s.nisn ?? '',
    s.name,
    s.gender,
    s.birthPlace ?? '',
    isoToDisplay(s.birthDate),
    s.className ?? '',
    s.address ?? '',
    s.fatherName ?? '',
    s.motherName ?? '',
    s.guardianName ?? '',
    s.parentPhone ?? '',
    s.status,
    s.graduateYear ?? '',
    s.nextSchool ?? '',
    s.transferYear ?? '',
    s.transferSchool ?? '',
  ])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFrom(headers, rows), 'Rekap Buku Induk')
  return wb
}

/** Untuk pratinjau: format tanggal agar terbaca manusiawi */
export { fmtDateDisplay as displayCell }

/* ---------- parsing daftar hadir bulanan (Absensi) ---------- */
/*
 * Mendukung 2 format file:
 * 1. Format resmi Lahseko (unduhan dari Pengaturan/template server):
 *    NO | NAMA SISWA | L/P | tanggal 01..31 | S | I | H | JLH —
 *    kolom libur merah, keterangan hari libur nasional pada baris siswa pertama.
 * 2. Format lama: NIS | Nama Siswa | "01 Sen" | "02 Sel" | ...
 */

export interface ParsedAttendanceImport {
  month: string // YYYY-MM dari isi file
  className: string // nama rombel dari isi file
  /** baris siswa: NIS (boleh kosong utk format baru) → sel per tanggal ISO */
  rows: { nis: string; name: string; cells: Record<string, string> }[]
  /** kolom tanggal ISO yang terbaca dari header */
  dates: string[]
  /** sel dengan kode tidak dikenal (dilewati + dilaporkan) */
  invalid: { nis: string; date: string; raw: string }[]
  /** hari libur nasional terdeteksi dari keterangan baris siswa pertama */
  holidays: { date: string; name: string }[]
}

const ATT_STATUS_MAP: Record<string, string> = {
  h: 'H', hd: 'H', hadir: 'H', p: 'H', masuk: 'H', '✓': 'H', v: 'H',
  s: 'S', sk: 'S', sakit: 'S', sick: 'S', ml: 'S',
  i: 'I', iz: 'I', izin: 'I', ijin: 'I', permit: 'I',
  a: 'A', al: 'A', alpha: 'A', alpa: 'A', tk: 'A', absent: 'A', absen: 'A', 'tanpa keterangan': 'A',
}

/** Normalisasi kode sel absensi → H/S/I/A; null = tidak dikenal */
export function normalizeAttCode(v: unknown): 'H' | 'S' | 'I' | 'A' | null {
  const s = String(v ?? '').trim().toLowerCase()
  if (!s) return null
  return (ATT_STATUS_MAP[s] as 'H' | 'S' | 'I' | 'A' | undefined) ?? null
}

/**
 * Identitas file: baris "KELAS : 2A" dan "BULAN JANUARI 2027" di atas tabel.
 * Template lama belum punya baris KELAS — diambil dari sheet Petunjuk.
 */
function readAttendanceIdentity(wb: XLSX.WorkBook, grid: unknown[][]) {
  const headerIdx = grid.findIndex((row) => row.some((c) => norm(c) === 'namasiswa'))
  const titles = grid.slice(0, Math.max(headerIdx, 0)).flat().map((c) => String(c ?? '').trim())

  let month = ''
  let className = ''
  for (const t of titles) {
    const bulan = t.match(/^BULAN\s*:?\s+([A-Za-z]+)\s+(\d{4})$/i)
    if (bulan) {
      const i = BULAN_ID.indexOf(bulan[1].toLowerCase())
      if (i >= 0) month = `${bulan[2]}-${String(i + 1).padStart(2, '0')}`
    }
    const kelas = t.match(/^KELAS\s*:\s*(.+)$/i)
    if (kelas) className = kelas[1].trim()
  }

  const guide = wb.Sheets['Petunjuk']
  if (!className && guide) {
    for (const row of XLSX.utils.sheet_to_json<unknown[]>(guide, { header: 1, defval: '' })) {
      const old = row.map(String).join(' ').match(/Kelas\s+(.+?)\s+·\s+\d{4}-\d{2}/)
      if (old) className = old[1].trim()
    }
  }

  if (!month || !className) {
    throw new Error(
      'Identitas kelas / bulan tidak ada di file. Pastikan ada baris "KELAS : …" dan "BULAN … (tahun)" di atas tabel, atau unduh template terbaru.'
    )
  }
  return { month, className }
}

const BULAN_ID = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']

/** Baca file daftar hadir → baris + tanggal + libur terdeteksi + sel tak valid */
export async function parseAttendanceImport(file: File): Promise<ParsedAttendanceImport> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', cellDates: true })
  const sheetName = wb.SheetNames.find((n) => norm(n).includes('daftarhadir') || norm(n).includes('bulanan')) ?? wb.SheetNames[0]
  const sheet = wb.Sheets[sheetName]
  if (!sheet) throw new Error('Sheet tidak ditemukan di dalam file')

  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: null })
  if (!grid.length) throw new Error('Sheet kosong — tidak ada data yang bisa dibaca')

  const { month, className } = readAttendanceIdentity(wb, grid)
  const [y, m] = month.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()

  /* cari baris judul "NAMA SISWA" */
  const headerIdx = grid.findIndex(
    (row) => Array.isArray(row) && row.some((c) => norm(c) === 'namasiswa')
  )
  if (headerIdx === -1) {
    throw new Error('Kolom "NAMA SISWA" tidak ditemukan. Gunakan template dari tombol Unduh Template.')
  }
  const headerRow = grid[headerIdx] as unknown[]

  /* format lama: ada kolom NIS pada baris yang sama dengan NAMA SISWA */
  const nisCol = headerRow.findIndex((c) => norm(c) === 'nis')
  const nameCol = headerRow.findIndex((c) => norm(c) === 'namasiswa')

  /* petakan kolom tanggal */
  const dateCols: { idx: number; iso: string }[] = []
  if (nisCol >= 0) {
    /* format lama — tanggal pada baris judul: ISO, "01 Sen", atau "1" */
    headerRow.forEach((h, idx) => {
      const s = String(h ?? '').trim()
      if (!s || idx === nisCol || idx === nameCol) return
      let iso: string | null = null
      let mm = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
      if (mm) iso = `${mm[1]}-${mm[2].padStart(2, '0')}-${mm[3].padStart(2, '0')}`
      else {
        mm = s.match(/^(\d{1,2})(?:\s|$|\D)/)
        if (mm) {
          const d = Number(mm[1])
          if (d >= 1 && d <= lastDay) iso = `${month}-${String(d).padStart(2, '0')}`
        }
      }
      if (iso && iso.startsWith(month)) dateCols.push({ idx, iso })
    })
  } else {
    /* format resmi — nomor tanggal (01..31) pada baris di bawah judul */
    const dayRow = (grid[headerIdx + 1] ?? []) as unknown[]
    dayRow.forEach((c, idx) => {
      if (idx === nameCol) return
      const s = String(c ?? '').trim()
      if (!s) return
      const mm = s.match(/^(\d{1,2})$/)
      if (!mm) return
      const d = Number(mm[1])
      if (d >= 1 && d <= lastDay) dateCols.push({ idx, iso: `${month}-${String(d).padStart(2, '0')}` })
    })
  }
  if (!dateCols.length) {
    throw new Error('Kolom tanggal tidak ditemukan — unduh template terbaru lalu isi sesuai petunjuk.')
  }

  const rows: ParsedAttendanceImport['rows'] = []
  const invalid: ParsedAttendanceImport['invalid'] = []
  const holidays: { date: string; name: string }[] = []

  const dataStart = nisCol >= 0 ? headerIdx + 1 : headerIdx + 2
  let firstDataRow = true

  for (let i = dataStart; i < grid.length; i++) {
    const row = grid[i]
    if (!Array.isArray(row)) continue

    const name = String(row[nameCol] ?? '').trim()
    const nis = nisCol >= 0 ? String(row[nisCol] ?? '').trim() : ''
    /* baris tanpa nama siswa = blok tanda tangan / kosong → lewati seluruhnya */
    if (!name) continue
    const cells: Record<string, string> = {}

    for (const { idx, iso } of dateCols) {
      const raw = String(row[idx] ?? '').trim()
      if (!raw) continue
      const code = normalizeAttCode(raw)
      if (code) {
        cells[iso] = code
      } else if (firstDataRow) {
        /* keterangan hari libur nasional — hanya pada baris siswa pertama */
        if (!holidays.some((h) => h.date === iso)) holidays.push({ date: iso, name: raw })
      } else {
        invalid.push({ nis: nis || name, date: iso, raw })
      }
    }

    firstDataRow = false
    rows.push({ nis, name, cells })
  }

  return { month, className, rows, dates: dateCols.map((d) => d.iso), invalid, holidays }
}
