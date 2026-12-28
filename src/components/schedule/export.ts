/** Unduh jadwal semua kelas: Excel (satu lembar per kelas) atau PDF (satu halaman per kelas) */
import { DAY_NAMES, toTime, type Placed } from '@/lib/jadwal/model'
import { toast } from 'sonner'
import { downloadSheets } from '@/lib/transfer/xlsx'
import { weekGrid } from './board'
import { nameMaps, type BoardData } from './shared'

function tables(board: BoardData) {
  const names = nameMaps(board.data)
  const { days, rows, breaks } = weekGrid(board)
  return board.data.classes.map((room) => {
    const at = (day: number, jp: number): Placed | undefined =>
      board.placed.find((p) => p.classId === room.id && p.day === day && p.jp <= jp && jp < p.jp + p.n)
    const body: string[][] = []
    if (days.some((d) => d.gaps.some((g) => g.afterJp === 0))) {
      body.push(['', ...days.map((d) => d.gaps.filter((g) => g.afterJp === 0).map((g) => `${g.label} ${toTime(g.start)}`).join(', '))])
    }
    for (let jp = 1; jp <= rows; jp++) {
      body.push([
        String(jp),
        ...days.map((d) => {
          const p = at(d.day, jp)
          const slot = d.slots[jp - 1]
          return p && slot ? `${names.subjects[p.subjectId] ?? ''}\n${toTime(slot.start)}-${toTime(slot.end)}` : ''
        }),
      ])
      if (breaks.includes(jp)) body.push(['', ...days.map(() => 'Istirahat')])
    }
    return { name: room.name, head: ['JP', ...days.map((d) => DAY_NAMES[d.day])], body }
  })
}

const fileName = (board: BoardData, ext: string) => `jadwal-${board.data.year.replace('/', '-')}-smt${board.data.semester}.${ext}`

export function exportExcel(board: BoardData) {
  downloadSheets(fileName(board, 'xlsx'), tables(board).map((t) => ({ name: `Kelas ${t.name}`, rows: [t.head, ...t.body] }))).catch(() => toast.error('Berkas gagal dibuat, coba lagi'))
}

export async function exportPdf(board: BoardData) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const pdf = new jsPDF({ orientation: 'landscape' })
  tables(board).forEach((t, i) => {
    if (i) pdf.addPage()
    pdf.setFontSize(13)
    pdf.text(`Jadwal Pelajaran Kelas ${t.name} - TA ${board.data.year} Semester ${board.data.semester}`, 14, 14)
    autoTable(pdf, {
      head: [t.head],
      body: t.body,
      startY: 20,
      theme: 'grid',
      styles: { fontSize: 9, halign: 'center', valign: 'middle', cellPadding: 1.6 },
      headStyles: { fillColor: [13, 148, 136] },
    })
  })
  pdf.save(fileName(board, 'pdf'))
}
