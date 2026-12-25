/** QR label buku: isi QR, pembacaan kode, dan matriks titik QR */
import QRCode from '@/vendor/qrcode'

const PREFIX = 'BUKU:'
const EC_MEDIUM = 0 // tingkat koreksi M: masih terbaca bila label sedikit kotor/tergores

/** Isi QR satu eksemplar, cth. "BUKU:BK-001:2" */
export const bookPayload = (code: string, copyNo: number) => `${PREFIX}${code}:${copyNo}`

/** Tulisan di bawah QR; bisa diketik bila QR rusak, cth. "BK-001/2" */
export const copyLabel = (code: string, copyNo: number) => `${code}/${copyNo}`

/** Hasil scan atau ketikan → kode buku + nomor eksemplar (null bila tidak disebut) */
export function parseBookCode(raw: string): { code: string; copyNo: number | null } | null {
  const text = raw.trim()
  if (!text) return null
  const qr = text.match(/^BUKU:(.+):(\d+)$/i)
  if (qr) return { code: qr[1], copyNo: Number(qr[2]) }
  const typed = text.match(/^(.+)\/(\d+)$/)
  if (typed) return { code: typed[1].trim(), copyNo: Number(typed[2]) }
  return { code: text, copyNo: null }
}

/** Matriks QR: true = titik hitam */
export function qrMatrix(text: string): boolean[][] {
  const qr = new QRCode(-1, EC_MEDIUM)
  // encoder menulis satu byte per karakter, jadi ubah dulu ke UTF-8
  qr.addData(String.fromCharCode(...new TextEncoder().encode(text)))
  qr.make()
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)))
}
