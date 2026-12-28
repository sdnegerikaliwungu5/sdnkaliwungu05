/** Peringkat kelas untuk rekap intrakurikuler & piagam penghargaan. */

/** rata-rata nilai akhir (2 desimal); mapel yang belum dinilai dilewati */
export function averageOf(finals: (number | null)[]): number | null {
  const filled = finals.filter((v): v is number => v !== null)
  if (!filled.length) return null
  return Math.round((filled.reduce((a, b) => a + b, 0) / filled.length) * 100) / 100
}

/** Peringkat per id; nilai sama = peringkat sama, peringkat berikutnya melompat. */
export function rankByAverage(students: { id: number; average: number | null }[]): Map<number, number> {
  const scored = students.filter((s) => s.average !== null)
  return new Map(scored.map((s) => [s.id, 1 + scored.filter((o) => o.average! > s.average!).length]))
}

export function formatAverage(v: number): string {
  return v.toFixed(2).replace('.', ',')
}

const SATUAN = ['', 'SATU', 'DUA', 'TIGA', 'EMPAT', 'LIMA', 'ENAM', 'TUJUH', 'DELAPAN', 'SEMBILAN']

function terbilang(n: number): string {
  if (n < 10) return SATUAN[n]
  if (n === 10) return 'SEPULUH'
  if (n === 11) return 'SEBELAS'
  if (n < 20) return `${SATUAN[n - 10]} BELAS`
  return [`${SATUAN[Math.floor(n / 10)]} PULUH`, SATUAN[n % 10]].filter(Boolean).join(' ')
}

/** 1 → PERTAMA, 4 → KEEMPAT, 11 → KESEBELAS */
export function rankWord(n: number): string {
  if (n === 1) return 'PERTAMA'
  return n > 0 && n < 100 ? `KE${terbilang(n)}` : `KE-${n}`
}
