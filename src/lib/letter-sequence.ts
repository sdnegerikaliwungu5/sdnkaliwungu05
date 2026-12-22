import { db } from '@/lib/db'
import { DEFAULT_LETTER_FORMAT, formatLetterNumber, letterSequencePattern } from '@/lib/letter-number'

export async function letterSettings() {
  const s = await db.school.findUnique({ where: { id: 'school' } })
  return {
    format: s?.letterFormat || DEFAULT_LETTER_FORMAT,
    digits: s?.letterDigits ?? 3,
    start: s?.letterStart ?? 1,
    startYear: s?.letterStartYear ?? null,
  }
}

/** Nomor berikutnya untuk surat bertanggal `date` — urutan mulai lagi tiap tahun */
export async function nextLetterNumber(date: string) {
  const { format, digits, start, startYear } = await letterSettings()
  const year = date.slice(0, 4)
  const pattern = letterSequencePattern(format, year)
  const letters = await db.letter.findMany({ select: { number: true, date: true } })
  const taken = new Set(letters.map((l) => l.number))
  const used = letters
    .filter((l) => l.date.startsWith(year))
    .map((l) => Number(l.number.match(pattern)?.[1] ?? 0))
  let seq = Math.max(String(startYear) === year ? start : 1, ...used.map((n) => n + 1))
  // format tanpa {TAHUN} bisa bentrok dengan surat tahun lalu — lompati
  while (taken.has(formatLetterNumber(format, seq, date, digits))) seq++
  return formatLetterNumber(format, seq, date, digits)
}
