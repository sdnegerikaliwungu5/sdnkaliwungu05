/** Lembar label QR buku (A4, 3 × 7 = 21 label per halaman) untuk digunting/ditempel */
import { bookPayload, copyLabel, qrMatrix } from './qr'

export interface BookLabel {
  code: string
  title: string
  copyNo: number
}

const COLS = 3
const ROWS = 7
const W = 65
const H = 39
const LEFT = (210 - COLS * W) / 2
const TOP = (297 - ROWS * H) / 2
const QR = 27 // mm, sisi QR tanpa margin putih

export async function buildLabelPdf(labels: BookLabel[], schoolName: string) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  labels.forEach((label, i) => {
    const slot = i % (COLS * ROWS)
    if (i && !slot) doc.addPage()
    const x = LEFT + (slot % COLS) * W
    const y = TOP + Math.floor(slot / COLS) * H

    doc.setDrawColor(180)
    doc.setLineWidth(0.1)
    doc.rect(x, y, W, H) // garis potong

    const matrix = qrMatrix(bookPayload(label.code, label.copyNo))
    const size = QR / matrix.length
    const qx = x + 4
    const qy = y + (H - QR) / 2
    doc.setFillColor(0, 0, 0)
    matrix.forEach((row, r) =>
      row.forEach((dark, c) => {
        // sedikit dilebihkan agar tidak muncul garis putih antar titik
        if (dark) doc.rect(qx + c * size, qy + r * size, size + 0.02, size + 0.02, 'F')
      })
    )

    const tx = qx + QR + 4
    const tw = x + W - tx - 2
    doc.setTextColor(0)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(doc.splitTextToSize(schoolName, tw).slice(0, 2), tx, y + 8)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text(doc.splitTextToSize(label.title, tw).slice(0, 4), tx, y + 16)
    doc.setFontSize(10)
    doc.text(doc.splitTextToSize(copyLabel(label.code, label.copyNo), tw).slice(0, 2), tx, y + H - 7)
  })

  return doc
}
