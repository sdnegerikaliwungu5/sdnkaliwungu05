/** Kokurikuler & ekstrakurikuler pada rapor. */

export const DIMENSIONS = [
  { key: 'iman', label: 'Keimanan dan Ketakwaan kepada Tuhan YME', text: 'keimanan dan ketakwaan kepada Tuhan YME' },
  { key: 'warga', label: 'Kewargaan', text: 'kewargaan' },
  { key: 'nalar', label: 'Penalaran Kritis', text: 'penalaran kritis' },
  { key: 'kreatif', label: 'Kreativitas', text: 'kreativitas' },
  { key: 'kolaborasi', label: 'Kolaborasi', text: 'kolaborasi' },
  { key: 'mandiri', label: 'Kemandirian', text: 'kemandirian' },
  { key: 'sehat', label: 'Kesehatan', text: 'kesehatan' },
  { key: 'komunikasi', label: 'Komunikasi', text: 'komunikasi' },
] as const

export const LEVELS = [
  { value: 1, label: 'Berkembang' },
  { value: 2, label: 'Cakap' },
  { value: 3, label: 'Mahir' },
] as const

export function parseDimensions(raw: unknown): string[] {
  let list = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  return DIMENSIONS.map((d) => d.key as string).filter((k) => list.includes(k))
}

export interface Capaian {
  kegiatan: string
  dimension: string
  level: number
}

function joinId(list: string[]): string {
  if (list.length < 2) return list[0] ?? ''
  if (list.length === 2) return `${list[0]} dan ${list[1]}`
  return `${list.slice(0, -1).join(', ')}, dan ${list[list.length - 1]}`
}

/** Deskripsi kokurikuler berbahasa positif, tanpa angka capaian. */
export function describeKokurikuler(name: string, items: Capaian[]): string {
  const nick = name.trim().split(/\s+/)[0] || 'murid'
  const who = `Ananda ${nick.charAt(0).toUpperCase()}${nick.slice(1).toLowerCase()}`
  const sentences: string[] = []
  for (const level of [3, 2, 1]) {
    // dimensi yang sama dari beberapa kegiatan digabung
    const byDimension = new Map<string, string[]>()
    for (const it of items.filter((i) => i.level === level)) {
      byDimension.set(it.dimension, [...(byDimension.get(it.dimension) ?? []), it.kegiatan])
    }
    if (!byDimension.size) continue
    const dims = DIMENSIONS.filter((d) => byDimension.has(d.key))
    const activities = [...new Set(dims.flatMap((d) => byDimension.get(d.key)!))]
    const what = joinId(dims.map((d) => d.text))
    const via = `melalui kegiatan ${joinId(activities)}`
    sentences.push(
      level === 3
        ? `${who} sudah mahir dalam ${what} ${via}.`
        : level === 2
          ? `${who} sudah cakap dalam ${what} ${via}.`
          : `${who} sedang berkembang dalam ${what} ${via} dan akan makin baik dengan terus berlatih.`
    )
  }
  return sentences.join(' ')
}

/** Pilihan kalimat keterangan ekstrakurikuler; {ekskul} diganti nama kegiatannya. */
export const EKSKUL_TEMPLATES = [
  { label: 'Sangat aktif', text: 'Sangat aktif mengikuti kegiatan {ekskul} dan menunjukkan semangat serta keterampilan yang sangat baik.' },
  { label: 'Aktif', text: 'Aktif mengikuti kegiatan {ekskul} dan mampu bekerja sama dengan baik.' },
  { label: 'Mulai berkembang', text: 'Mulai menunjukkan minat dalam kegiatan {ekskul} dan terus berkembang dengan bimbingan.' },
] as const

export function fillTemplate(text: string, ekskul: string): string {
  return text.replaceAll('{ekskul}', ekskul)
}
