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

/** Nomor urut sebuah surat; surat lama dibaca dari teks nomornya */
export function sequenceOf(letter: { number: string; sequence: number | null }, format: string, year: string) {
  return letter.sequence ?? (Number(letter.number.match(letterSequencePattern(format, year))?.[1]) || null)
}

/**
 * Susun nomor surat bertanggal `date` dari `template` (kosong = format sekolah).
 * Urutan mulai lagi dari 1 tiap tahun; `keep` mempertahankan nomor urut lama.
 */
export async function buildLetterNumber(
  date: string,
  opts: { template?: string | null; keep?: number | null; excludeId?: number } = {}
) {
  const { format, digits, start, startYear } = await letterSettings()
  const year = date.slice(0, 4)
  const template = opts.template || format
  const others = await db.letter.findMany({
    where: { date: { startsWith: year }, ...(opts.excludeId ? { id: { not: opts.excludeId } } : {}) },
    select: { number: true, sequence: true },
  })
  const used = others.map((l) => sequenceOf(l, format, year) ?? 0)
  const taken = new Set(others.map((l) => l.number))
  let sequence = opts.keep ?? Math.max(String(startYear) === year ? start : 1, ...used.map((n) => n + 1))
  if (!opts.keep) while (taken.has(formatLetterNumber(template, sequence, date, digits))) sequence++
  return { number: formatLetterNumber(template, sequence, date, digits), sequence, numberTemplate: template }
}

export const hasOneSequenceToken = (template: string) => template.split('{NOMOR}').length === 2
