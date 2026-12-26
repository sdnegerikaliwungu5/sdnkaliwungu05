export const BOOK_CATEGORIES = ['Agama', 'Pelajaran', 'Pengetahuan Umum', 'Cerita Anak', 'Keterampilan dan Hiburan']

export const DEFAULT_CATEGORY = 'Pengetahuan Umum'

/** kategori sebelum disederhanakan menjadi lima (berkas Excel lama masih memakainya) */
const LEGACY: Record<string, string> = { fiksi: 'Cerita Anak', majalah: 'Keterampilan dan Hiburan' }

export function normalizeCategory(value: unknown): string {
  const text = String(value ?? '').trim().toLowerCase().replace(/\s*&\s*/g, ' dan ')
  return BOOK_CATEGORIES.find((c) => c.toLowerCase() === text) ?? LEGACY[text] ?? DEFAULT_CATEGORY
}
