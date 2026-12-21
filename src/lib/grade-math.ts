/**
 * Perhitungan nilai Lahseko — dipakai bersama oleh API & UI.
 *
 * Konteks penilaian (Kurikulum Merdeka, jenjang SD):
 * - LM (Lingkup Materi) = rata-rata nilai sumatif semua TP (Tujuan Pembelajaran).
 * - ASTS = Asesmen Sumatif Tengah Semester, ASAS = Asesmen Sumatif Akhir Semester
 *   (field DB tetap `sts` / `sas` agar kompatibel dengan data lama).
 * - Nilai akhir rapor dihitung tertimbang: bobot LM / ASTS / ASAS (RaporConfig).
 *   Rapor TENGAH semester hanya mengakumulasi LM + ASTS; rapor AKHIR semester
 *   mengakumulasi LM + ASTS + ASAS. Komponen yang kosong tidak dihitung —
 *   bobot dinormalisasi terhadap komponen yang terisi.
 */

/** Periode rapor: tengah semester (LM + ASTS) atau akhir semester (LM + ASTS + ASAS) */
export type RaporPeriod = 'tengah' | 'akhir'

/** Bobot komponen terhadap nilai akhir (persen; tidak wajib berjumlah 100) */
export type RaporWeights = {
  lm: number
  asts: number
  asas: number
}

export const DEFAULT_WEIGHTS: RaporWeights = { lm: 40, asts: 30, asas: 30 }

/**
 * Rentang predikat capaian kompetensi (batas bawah nilai TP):
 * sangat baik / baik / cukup baik — di bawah "cukup" → masih perlu bimbingan.
 * Dapat diatur operator/kepsek (Pengaturan rapor) dan memengaruhi deskripsi
 * capaian kompetensi tiap TP pada rapor.
 */
export type PredicateThresholds = {
  sangatBaik: number
  baik: number
  cukup: number
}

export const DEFAULT_PREDICATES: PredicateThresholds = { sangatBaik: 90, baik: 80, cukup: 75 }

/** Validasi rentang: 0 ≤ cukup < baik < sangatBaik ≤ 100 */
export function validPredicates(t: PredicateThresholds): boolean {
  return (
    Number.isFinite(t.cukup) && Number.isFinite(t.baik) && Number.isFinite(t.sangatBaik) &&
    t.cukup >= 0 && t.cukup < 100 &&
    t.baik > t.cukup && t.baik <= 100 &&
    t.sangatBaik > t.baik && t.sangatBaik <= 100
  )
}

export type GradeComponents = {
  tpValues: (number | null)[]
  sts: number | null
  sas: number | null
}

/** Rata-rata nilai sumatif TP yang sudah terisi (null bila belum ada sama sekali) */
export function tpAverage(tpValues: (number | null)[]): number | null {
  const filled = tpValues.filter((v): v is number => v !== null && Number.isFinite(v))
  if (!filled.length) return null
  return filled.reduce((a, b) => a + b, 0) / filled.length
}

/**
 * Nilai akhir rapor — tertimbang & ternormalisasi.
 * - period 'tengah': hanya LM + ASTS yang dihitung (ASAS diabaikan).
 * - period 'akhir' : LM + ASTS + ASAS.
 * - Komponen kosong dilewati; bobot komponen terisi dinormalisasi.
 *   Contoh: bobot 40/30/30 dengan ASAS kosong → (LM×40 + ASTS×30) / 70.
 */
export function finalGrade(
  { tpValues, sts, sas }: GradeComponents,
  weights: RaporWeights = DEFAULT_WEIGHTS,
  period: RaporPeriod = 'akhir'
): number | null {
  const lm = tpAverage(tpValues)
  const comps: { v: number; w: number }[] = []
  if (lm !== null) comps.push({ v: lm, w: weights.lm })
  if (sts !== null && Number.isFinite(sts)) comps.push({ v: sts, w: weights.asts })
  if (period === 'akhir' && sas !== null && Number.isFinite(sas)) comps.push({ v: sas, w: weights.asas })
  const wSum = comps.reduce((a, c) => a + c.w, 0)
  if (!comps.length || wSum <= 0) return null
  return Math.round(comps.reduce((a, c) => a + c.v * c.w, 0) / wSum)
}

/* ===================== Uraian Capaian Kompetensi ===================== */

/** Predikat capaian dari nilai TP sesuai rentang yang diatur (default SD) */
export function predicateLabel(score: number, t: PredicateThresholds = DEFAULT_PREDICATES): string {
  if (score >= t.sangatBaik) return 'sangat baik'
  if (score >= t.baik) return 'baik'
  if (score >= t.cukup) return 'cukup baik'
  return 'masih perlu bimbingan'
}

function joinID(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} dan ${items[items.length - 1]}`
}

/**
 * Uraian ketercapaian tujuan pembelajaran (Capaian Kompetensi rapor).
 * Dibangun otomatis dari judul + nilai tiap TP, dikelompokkan per predikat.
 * Contoh: "Ananda Budi menunjukkan penguasaan yang sangat baik dalam A dan B;
 * serta menunjukkan penguasaan yang baik dalam C."
 */
export function buildUraian(
  studentName: string,
  tps: { title: string; score: number | null }[],
  t: PredicateThresholds = DEFAULT_PREDICATES
): string {
  const filled = tps.filter((tp): tp is { title: string; score: number } => tp.score !== null && Number.isFinite(tp.score))
  if (!filled.length) return 'Belum ada data capaian pembelajaran untuk mata pelajaran ini.'

  const order: { label: string; phrase: (x: string) => string }[] = [
    { label: 'sangat baik', phrase: (x) => `menunjukkan penguasaan yang sangat baik dalam ${x}` },
    { label: 'baik', phrase: (x) => `menunjukkan penguasaan yang baik dalam ${x}` },
    { label: 'cukup baik', phrase: (x) => `menunjukkan penguasaan yang cukup baik dalam ${x}` },
    { label: 'masih perlu bimbingan', phrase: (x) => `masih perlu bimbingan dalam ${x}` },
  ]
  const phrases: string[] = []
  for (const o of order) {
    const titles = filled.filter((tp) => predicateLabel(tp.score, t) === o.label).map((tp) => tp.title.trim())
    if (titles.length) phrases.push(o.phrase(joinID(titles)))
  }
  return `Ananda ${studentName} ${phrases.join('; ')}.`
}

/* ===================== Utilitas umum ===================== */

/** Batasi nilai 0–100 (presisi 2 desimal) */
export function clampScore(v: number): number {
  return Math.round(Math.min(100, Math.max(0, v)) * 100) / 100
}

/** Format angka gaya Indonesia: 87,5 */
export function fmtScore(v: number | null | undefined, maxDecimal = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–'
  const rounded = Math.round(v * 10 ** maxDecimal) / 10 ** maxDecimal
  return String(rounded).replace('.', ',')
}

/** Fase Kurikulum Merdeka dari tingkat kelas (1–2 → A, 3–4 → B, 5–6 → C) */
export function faseOfLevel(level: number | null | undefined): string {
  if (!level) return '-'
  if (level <= 2) return 'A'
  if (level <= 4) return 'B'
  return 'C'
}

/** Rentang tanggal semester (YYYY-MM-DD) dari tahun pelajaran "2025/2026" */
export function semesterRange(academicYear: string, semester: string): { from: string; to: string } {
  const m = academicYear.match(/^(\d{4})\/(\d{4})$/)
  const y1 = m ? m[1] : '2025'
  const y2 = m ? m[2] : '2026'
  return semester === '2'
    ? { from: `${y2}-01-01`, to: `${y2}-06-30` }
    : { from: `${y1}-07-01`, to: `${y1}-12-31` }
}
