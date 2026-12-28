/**
 * Merapikan workbook SheetJS (yang tidak bisa menggambar garis) menjadi workbook ExcelJS:
 * garis tabel, kepala tabel berwarna, dan lebar kolom mengikuti isi. Nilai sel tidak diubah,
 * sehingga berkasnya tetap bisa diimpor kembali.
 */
import type ExcelJS from 'exceljs'
import type * as XLSX from 'xlsx'

const HEAD = 'FFA9B7E6' // turunan biru logo Lahseko
const BLANK_ROWS = 25 // baris kosong bergaris pada format yang belum berisi data

function position(address: string): [number, number] {
  const [, letters, row] = address.match(/^([A-Z]+)(\d+)$/)!
  return [Number(row) - 1, [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1]
}

export function styleWorkbook(source: XLSX.WorkBook, target: ExcelJS.Workbook): ExcelJS.Workbook {
  const thin = { style: 'thin' as const, color: { argb: 'FF808080' } }
  const border = { top: thin, left: thin, bottom: thin, right: thin }

  source.SheetNames.forEach((name, index) => {
    const from = source.Sheets[name]
    const to = target.addWorksheet(name, { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
    if (source.Workbook?.Sheets?.[index]?.Hidden) to.state = 'hidden'

    const grid: (XLSX.CellObject | undefined)[][] = []
    let width = 0
    for (const address of Object.keys(from)) {
      if (address.startsWith('!')) continue
      const [r, c] = position(address)
      ;(grid[r] ??= [])[c] = from[address] as XLSX.CellObject
      width = Math.max(width, c + 1)
    }
    const filled = (r: number) => (grid[r] ?? []).flatMap((cell, c) => (cell && String(cell.v ?? '') !== '' ? [c] : []))

    // baris kepala: diawali NIS/No/Kolom, atau baris pertama bila berisi lebih dari satu judul
    let head = grid.findIndex((_, r) => /^(nis|no\.?|kolom)$/i.test(String(grid[r]?.[0]?.v ?? '').trim()))
    if (head < 0 && filled(0).length > 1 && !/^\d+$/.test(String(grid[0]?.[0]?.v ?? ''))) head = 0

    const needsBlank = head >= 0 && grid.length === head + 1
    const rows = needsBlank ? head + 1 + BLANK_ROWS : grid.length
    const longest: number[] = Array.from({ length: width }, () => 0)

    for (let r = 0; r < rows; r++) {
      const used = filled(r)
      // judul di atas tabel: satu sel saja pada baris paling atas
      const title = r === 0 && head !== 0 && used.length === 1 && (width > 1 || head < 0)
      const inTable = head >= 0 && r >= head
      const last = inTable ? width - 1 : used.length ? used[used.length - 1] : -1
      for (let c = 0; c <= last; c++) {
        const cell = grid[r]?.[c]
        const out = to.getCell(r + 1, c + 1)
        if (cell && cell.v !== undefined) out.value = cell.f ? { formula: cell.f, result: cell.v as number } : (cell.v as ExcelJS.CellValue)
        if (cell?.z && cell.z !== 'General') out.numFmt = String(cell.z)
        out.alignment = { vertical: 'middle', wrapText: !title, horizontal: r === head ? 'center' : undefined }
        if (title) {
          out.font = { bold: true, size: 12 }
          continue
        }
        out.border = border
        if (r === head) {
          out.font = { bold: true }
          out.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEAD } }
        }
        longest[c] = Math.max(longest[c], String(cell?.v ?? '').length)
      }
    }

    for (const m of from['!merges'] ?? []) to.mergeCells(m.s.r + 1, m.s.c + 1, m.e.r + 1, m.e.c + 1)
    longest.forEach((length, c) => {
      const given = from['!cols']?.[c]
      const column = to.getColumn(c + 1)
      column.width = Math.max(given?.wch ?? 0, Math.min(50, Math.max(8, length + 3)))
      if (given?.hidden) column.hidden = true
    })
    if (head >= 0) to.views = [{ state: 'frozen', ySplit: head + 1 }]
  })
  return target
}

/** Unduh workbook SheetJS dalam bentuk yang sudah dirapikan (sisi browser). */
export async function downloadStyled(source: XLSX.WorkBook, filename: string) {
  const Excel = (await import('exceljs')).default
  const buffer = await styleWorkbook(source, new Excel.Workbook()).xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
