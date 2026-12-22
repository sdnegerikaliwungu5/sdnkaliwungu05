/**
 * Format nomor surat: teks statis bebas + bagian dinamis
 * {NOMOR} (urut), {BULAN} (01), {ROMAWI} (I–XII), {TAHUN}.
 */
export const DEFAULT_LETTER_FORMAT = '421.2/{NOMOR}/SDN3-{TAHUN}'
export const LETTER_TOKENS = ['{NOMOR}', '{BULAN}', '{ROMAWI}', '{TAHUN}'] as const

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** date: YYYY-MM-DD */
export function formatLetterNumber(format: string, seq: number, date: string, digits: number) {
  const month = Number(date.slice(5, 7))
  return format
    .replaceAll('{NOMOR}', String(seq).padStart(digits, '0'))
    .replaceAll('{BULAN}', String(month).padStart(2, '0'))
    .replaceAll('{ROMAWI}', ROMAWI[month - 1] ?? '')
    .replaceAll('{TAHUN}', date.slice(0, 4))
}

/** Pola untuk membaca nomor urut dari surat tahun yang sama */
export function letterSequencePattern(format: string, year: string) {
  const escaped = format.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(?!NOMOR\}|BULAN\}|ROMAWI\}|TAHUN\})/g, '\\{')
  let captured = false
  const source = escaped
    .replace(/\{NOMOR\}/g, () => (captured ? '\\d+' : ((captured = true), '(\\d+)')))
    .replace(/\{BULAN\}/g, '\\d{2}')
    .replace(/\{ROMAWI\}/g, '[IVX]+')
    .replace(/\{TAHUN\}/g, year)
  return new RegExp(`^${source}$`)
}
