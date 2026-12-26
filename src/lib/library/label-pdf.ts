/** Lembar label QR buku (A4, 3 × 7 = 21 label per halaman) untuk digunting/ditempel */
import { bookPayload, copyLabel, qrMatrix } from './qr'

export interface BookLabel {
  code: string
  title: string
  author: string
  category: string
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

  // dikelompokkan per kategori agar mudah disusun ke lemari
  const sorted = [...labels].sort(
    (a, b) => a.category.localeCompare(b.category, 'id') || a.title.localeCompare(b.title, 'id') || a.code.localeCompare(b.code) || a.copyNo - b.copyNo
  )

  sorted.forEach((label, i) => {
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
    const lines = (text: string, max: number): string[] => doc.splitTextToSize(text, tw).slice(0, max)
    doc.setTextColor(0)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6)
    doc.text(lines(schoolName, 1), tx, y + 5)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.text(lines(label.title, 3), tx, y + 10)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(lines(label.author, 1), tx, y + 22.5)
    // kategori dalam kotak agar cepat terlihat di rak
    doc.setDrawColor(0)
    doc.setLineWidth(0.35)
    doc.rect(tx, y + 24.8, tw, 5.4)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    const category = label.category.toUpperCase()
    if (doc.getTextWidth(category) <= tw - 1) {
      doc.text(category, tx + tw / 2, y + 28.6, { align: 'center' })
    } else {
      // nama kategori panjang: dua baris huruf lebih kecil dalam kotak yang sama
      doc.setFontSize(6)
      doc.text(lines(category, 2), tx + tw / 2, y + 27, { align: 'center', lineHeightFactor: 1.05 })
    }
    doc.setFontSize(9)
    doc.text(lines(copyLabel(label.code, label.copyNo), 1), tx, y + H - 4)
  })

  return doc
}
