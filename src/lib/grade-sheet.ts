/**
 * Format Excel nilai: identitas (kelas, mapel, periode) di atas tabel, sehingga saat
 * diimpor nilai masuk ke tempat yang benar walau layar sedang membuka kelas lain.
 */
export const IDENTITY = ['Kelas', 'Mata Pelajaran', 'Semester', 'Tahun Ajaran'] as const
const TITLE_LABEL = 'Tujuan Pembelajaran →'

export interface SheetInput {
  className: string
  subjectName: string
  semester: string
  academicYear: string
  tpTitles: string[]
  students: { nis: string; name: string; tp: (number | null)[]; sts: number | null; sas: number | null; final?: number | null }[]
}
type Cell = string | number | null

export function sheetRows(s: SheetInput, withFinal: boolean): Cell[][] {
  const values = [s.className, s.subjectName, s.semester, s.academicYear]
  return [
    ['FORMAT NILAI — isi kolom nilai saja. Sel kosong tidak mengubah nilai yang sudah ada.'],
    ...IDENTITY.map((label, i) => [label, values[i]]),
    [],
    ['', TITLE_LABEL, ...s.tpTitles],
    ['NIS', 'Nama Siswa', ...s.tpTitles.map((_, i) => `TP ${i + 1}`), 'ASTS', 'ASAS', ...(withFinal ? ['Nilai Akhir'] : [])],
    ...s.students.map((x) => [x.nis, x.name, ...x.tp, x.sts, x.sas, ...(withFinal ? [x.final ?? null] : [])]),
  ]
}

export interface ParsedSheet {
  className: string
  subjectName: string
  semester: string
  academicYear: string
  columns: { index: number; kind: 'tp' | 'sts' | 'sas'; number: number; title: string }[]
  rows: { nis: string; name: string; cells: unknown[] }[]
}

const text = (v: unknown) => String(v ?? '').trim()

/** null = lembar ini bukan format nilai (mis. lembar petunjuk) */
export function parseSheet(grid: unknown[][]): ParsedSheet | null {
  const head = grid.findIndex((r) => text(r?.[0]) === 'NIS' && /nama/i.test(text(r?.[1])))
  if (head < 0) return null
  const above = grid.slice(0, head)
  const identity = IDENTITY.map((label) => text(above.find((r) => text(r?.[0]).toLowerCase() === label.toLowerCase())?.[1]))
  if (identity.some((v) => !v)) return null
  const [className, subjectName, semester, academicYear] = identity
  const titles = above.find((r) => text(r?.[1]) === TITLE_LABEL) ?? []
  const columns = grid[head].flatMap((cell, index): ParsedSheet['columns'] => {
    const h = text(cell).toUpperCase()
    if (h === 'ASTS' || h === 'ASAS') return [{ index, kind: h === 'ASTS' ? 'sts' : 'sas', number: 0, title: '' }]
    const tp = h.match(/^TP\s*(\d+)$/)
    return tp ? [{ index, kind: 'tp', number: Number(tp[1]), title: text(titles[index]) }] : []
  })
  const rows = grid.slice(head + 1).flatMap((r) => {
    const nis = text(r?.[0])
    const name = text(r?.[1])
    return nis || name ? [{ nis, name, cells: r }] : []
  })
  return { className, subjectName, semester, academicYear, columns, rows }
}

/** TP yang dimaksud sebuah kolom; judul didahulukan agar tidak tertukar bila urutan TP berubah */
export function matchTp<T extends { title: string }>(tps: T[], column: { number: number; title: string }): T | undefined {
  const byNumber = tps[column.number - 1]
  if (!column.title || byNumber?.title.trim() === column.title) return byNumber
  return tps.find((t) => t.title.trim() === column.title)
}

/** sel → angka; null = kosong atau bukan angka (tidak mengubah apa pun) */
export function parseScore(raw: unknown): number | null {
  const value = text(raw).replace(',', '.')
  const n = Number(value)
  return value && Number.isFinite(n) ? n : null
}

/** nama lembar Excel: maks 31 karakter, tanpa karakter terlarang, unik */
export function sheetName(name: string, used: Set<string>) {
  const base = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Nilai'
  let next = base
  for (let i = 2; used.has(next.toLowerCase()); i++) next = `${base.slice(0, 28)} ${i}`
  used.add(next.toLowerCase())
  return next
}
