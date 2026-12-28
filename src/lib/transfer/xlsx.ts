/** Baca & tulis berkas Excel (sisi browser) */
import * as XLSX from 'xlsx'
import type { Column, Row } from '@/lib/transfer/spec'

export function downloadSheets(filename: string, sheets: { name: string; rows: (string | number)[][] }[]) {
  const wb = XLSX.utils.book_new()
  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows)
    ws['!cols'] = (s.rows[0] ?? []).map((_, i) => ({
      wch: Math.min(50, Math.max(8, ...s.rows.map((r) => String(r[i] ?? '').length + 2))),
    }))
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
  }
  XLSX.writeFile(wb, filename)
}

export function toTable(columns: Column[], rows: Record<string, unknown>[]) {
  return [
    columns.map((c) => c.header),
    ...rows.map((r) =>
      columns.map((c) => {
        const v = r[c.key]
        return typeof v === 'number' ? v : String(v ?? '')
      })
    ),
  ]
}

/** isi lembar pertama apa adanya (baris judul + data) */
export async function readGrid(file: File): Promise<unknown[][]> {
  const wb = XLSX.read(await file.arrayBuffer())
  return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' })
}

/** tanggal: angka serial Excel, DD/MM/YYYY, atau YYYY-MM-DD */
export function cellToDate(v: unknown): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v)
    return d ? `${d.y}-${pad(d.m)}-${pad(d.d)}` : String(v)
  }
  const s = String(v ?? '').trim()
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  return m ? `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}` : s
}

export async function readRows(file: File, columns: Column[], sheetName?: string): Promise<Row[]> {
  const wb = XLSX.read(await file.arrayBuffer())
  const sheet = wb.Sheets[sheetName && wb.Sheets[sheetName] ? sheetName : wb.SheetNames[0]]
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, blankrows: true, defval: '' })
  const norm = (v: unknown) => String(v ?? '').trim().toLowerCase()
  const header = (grid[0] ?? []).map(norm)
  const at = columns.map((c) => header.indexOf(norm(c.header)))
  const missing = columns.filter((c, i) => c.required && at[i] < 0)
  if (missing.length) throw new Error(`Kolom tidak ada: ${missing.map((c) => c.header).join(', ')}. Gunakan template.`)
  if (at.every((i) => i < 0)) throw new Error('Judul kolom tidak cocok. Gunakan template.')
  const rows = grid.slice(1).map((line) =>
    Object.fromEntries(
      columns.map((c, i) => {
        const v = at[i] < 0 ? '' : line[at[i]]
        return [c.key, c.type === 'date' ? cellToDate(v) : String(v ?? '')]
      })
    )
  )
  while (rows.length && Object.values(rows[rows.length - 1]).every((v) => !v.trim())) rows.pop()
  return rows
}
