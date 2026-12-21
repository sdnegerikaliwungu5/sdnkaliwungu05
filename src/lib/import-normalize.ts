/**
 * Normalisasi nilai import Excel (Buku Induk) — dipakai route import di server.
 * Menangani: tanggal serial Excel, format tanggal umum, gender, status, kelas, skor 0–100.
 */

const MONTHS_ID = [
  'januari', 'februari', 'maret', 'april', 'mei', 'juni',
  'juli', 'agustus', 'september', 'oktober', 'november', 'desember',
]

/** Sel apa pun → string bersih ('' jika kosong) */
export function cellStr(v: unknown): string {
  if (v === null || v === undefined) return ''
  return String(v).trim()
}

/**
 * Sel tanggal Excel → 'YYYY-MM-DD' | null.
 * Mendukung: angka serial Excel (1900 system, dengan bug 1900-02-29),
 * objek Date, 'YYYY-MM-DD', 'DD/MM/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY',
 * 'DD Month YYYY' (Indonesia/Inggris), 'YYYY/MM/DD'.
 */
export function parseExcelDate(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null
  if (v instanceof Date && !isNaN(v.getTime())) return toISO(v)

  // angka serial Excel
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (v < 20 || v > 80000) return null // di luar rentang tanggal wajar (1900..2119)
    const ms = Math.round((v - 25569) * 86_400_000) // 25569 = 1970-01-01 dalam serial
    const d = new Date(ms)
    return isNaN(d.getTime()) ? null : toISOUTC(d)
  }

  const s = String(v).trim()
  if (!s) return null

  // ISO: YYYY-MM-DD atau YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
  if (m) return fmt(Number(m[1]), Number(m[2]), Number(m[3]))

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (paling umum di Indonesia)
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (m) return fmt(Number(m[3]), Number(m[2]), Number(m[1]))

  // '12 Maret 2017' / '12 March 2017'
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$/)
  if (m) {
    const mon = monthFromName(m[2])
    if (mon) return fmt(Number(m[3]), mon, Number(m[1]))
    return null
  }

  // 'Maret 12, 2017'
  m = s.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/)
  if (m) {
    const mon = monthFromName(m[1])
    if (mon) return fmt(Number(m[3]), mon, Number(m[2]))
    return null
  }

  // fallback: Date.parse ('12 Mar 2017' dll)
  const d = new Date(s)
  if (!isNaN(d.getTime()) && d.getFullYear() > 1900 && d.getFullYear() < 2100) return toISO(d)

  return null
}

function monthFromName(name: string): number | null {
  const n = name.toLowerCase()
  const idx = MONTHS_ID.findIndex((mo) => mo.startsWith(n.slice(0, 3)))
  if (idx >= 0) return idx + 1
  const en = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
  const ei = en.findIndex((mo) => mo.startsWith(n.slice(0, 3)))
  return ei >= 0 ? ei + 1 : null
}

function fmt(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function toISOUTC(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** 'L'/'P' dari berbagai input; null = tidak valid/ kosong */
export function normalizeGender(v: unknown): 'L' | 'P' | null {
  const s = cellStr(v).toLowerCase()
  if (!s) return null
  if (['l', 'lk', 'laki-laki', 'laki laki', 'lelaki', 'pria', 'm', 'male', 'cowok'].includes(s)) return 'L'
  if (['p', 'pr', 'perempuan', 'wanita', 'f', 'female', 'cewek'].includes(s)) return 'P'
  return null
}

/** Status siswa; mendukung alias lama (pindah/keluar → mutasi); null = tidak valid */
export function normalizeStatus(v: unknown): 'Aktif' | 'Lulus' | 'Mutasi' | null {
  const s = cellStr(v).toLowerCase()
  if (!s) return null
  if (['aktif', 'active', 'masih aktif'].includes(s)) return 'Aktif'
  if (['lulus', 'alumni', 'graduate', 'sudah lulus'].includes(s)) return 'Lulus'
  if (['mutasi', 'pindah', 'keluar', 'pindah sekolah', 'transfer', ' keluar sekolah'.trim()].includes(s)) return 'Mutasi'
  return null
}

/** '6' / '6A' / 'VI' / 6 → level 1..6; null = tidak valid */
export function parseClassLevel(v: unknown): number | null {
  const s = cellStr(v)
  if (!s) return null
  const m = s.match(/^(\d)/)
  if (m) {
    const n = Number(m[1])
    return n >= 1 && n <= 6 ? n : null
  }
  const roman: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 }
  const r = roman[s.toLowerCase().replace(/[^ivx]/g, '')]
  return r ?? null
}

/** Sel nilai → number 0..100; null = kosong; undefined = tidak valid */
export function parseScoreCell(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  if (s === '') return null
  const n = Number(s.replace(',', '.'))
  if (!Number.isFinite(n)) return undefined
  if (n < 0 || n > 100) return undefined
  return Math.round(n * 10) / 10
}

/** Angka bulat non-negatif (kehadiran); null = kosong; undefined = tidak valid */
export function parseCountCell(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  if (s === '') return null
  const n = Number(s.replace(',', '.'))
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return undefined
  return n
}

/** Tahun (4 digit) → number | null */
export function parseYear(v: unknown): number | null {
  const s = cellStr(v)
  if (!s) return null
  const m = s.match(/(\d{4})/)
  if (!m) return null
  const y = Number(m[1])
  return y >= 1990 && y <= 2100 ? y : null
}

/** '2024/2025' | '2024-2025' | '2024 2025' | 2024 → '2024/2025'; null = tidak valid */
export function parseAcademicYear(v: unknown, fallback?: string): string | null {
  const s = cellStr(v)
  if (!s) return fallback ?? null
  const m = s.match(/(\d{4})\s*[-/.]\s*(\d{4})/)
  if (m) {
    const a = Number(m[1])
    const b = Number(m[2])
    if (b === a + 1) return `${a}/${b}`
    return null
  }
  const single = s.match(/^(\d{4})$/)
  if (single) {
    const a = Number(single[1])
    return `${a}/${a + 1}`
  }
  return null
}

/** Perbandingan NIS numerik (panjang beda tetap benar), fallback alfabetis */
export function compareNis(a: string, b: string): number {
  const na = Number(a)
  const nb = Number(b)
  const aNum = Number.isFinite(na) && /^\d+$/.test(a)
  const bNum = Number.isFinite(nb) && /^\d+$/.test(b)
  if (aNum && bNum) return na - nb
  if (aNum) return -1
  if (bNum) return 1
  return a.localeCompare(b, 'id')
}

/** Kode absensi umum → status baku; null = tidak dikenali.
 *  Menerima: H/HD/HADIR/P → hadir · S/SAKIT → sakit · I/IZIN/IJIN → izin · A/ALPHA/ALPA/TK/TANPA KETERANGAN/ABSEN → alpha */
export function normalizeAttendanceStatus(v: unknown): 'hadir' | 'sakit' | 'izin' | 'alpha' | null {
  const s = cellStr(v).toLowerCase()
  if (!s) return null
  if (['h', 'hd', 'hadir', 'p', 'present', '✓', 'v', 'masuk'].includes(s)) return 'hadir'
  if (['s', 'sk', 'sakit', 'sick', 'ml'].includes(s)) return 'sakit'
  if (['i', 'iz', 'izin', 'ijin', 'permit'].includes(s)) return 'izin'
  if (['a', 'al', 'alpha', 'alpa', 'tk', 'tanpa keterangan', 'absent', 'absen'].includes(s)) return 'alpha'
  return null
}
