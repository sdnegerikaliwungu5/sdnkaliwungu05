/**
 * Nomor urut mata pelajaran (mulai dari 1). Bila sebuah nomor diberikan ke mapel
 * lain, pemilik lama nomor itu dipindah ke urutan terakhir; mapel lain tetap.
 */
export type OrderNumbers = Map<number, number>

/** items sudah terurut; nilai lama yang kembar / < 1 dinomori ulang 1..n */
export function numberItems(items: { id: number; order: number }[]): OrderNumbers {
  const valid = new Set(items.map((i) => i.order)).size === items.length && items.every((i) => i.order >= 1)
  return new Map(items.map((i, at) => [i.id, valid ? i.order : at + 1]))
}

export function assignNumber(numbers: OrderNumbers, id: number, n: number): OrderNumbers {
  const next = new Map(numbers)
  const last = Math.max(n, ...numbers.values())
  for (const [other, value] of numbers) if (other !== id && value === n) next.set(other, last + 1)
  return next.set(id, n)
}

/** Urutan khusus rombel: JSON {idMapel: nomor}; format lama berupa array id */
export function parseClassOrder(raw: string | null | undefined): OrderNumbers {
  try {
    const v: unknown = JSON.parse(raw ?? '{}')
    const pairs: [number, number][] = Array.isArray(v)
      ? v.map((id, i) => [Number(id), i + 1])
      : Object.entries((v ?? {}) as Record<string, unknown>).map(([id, n]) => [Number(id), Number(n)])
    return new Map(pairs.filter(([id, n]) => Number.isInteger(id) && Number.isInteger(n) && n >= 1))
  } catch {
    return new Map()
  }
}

export function stringifyClassOrder(numbers: OrderNumbers) {
  return JSON.stringify(Object.fromEntries(numbers))
}

/** Nomor tiap mapel di sebuah rombel; yang belum diatur mengikuti urutan sekolah */
export function classNumbers(subjects: { id: number; order: number }[], raw: string | null | undefined) {
  const own = parseClassOrder(raw)
  if (!own.size) return numberItems(subjects)
  const numbers: OrderNumbers = new Map()
  for (const s of subjects) if (own.has(s.id)) numbers.set(s.id, own.get(s.id)!)
  let last = Math.max(0, ...numbers.values())
  for (const s of subjects) if (!numbers.has(s.id)) numbers.set(s.id, ++last)
  return numbers
}
