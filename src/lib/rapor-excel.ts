/** Format & pembacaan Excel kokurikuler dan ekstrakurikuler (tanpa pustaka, agar mudah diuji). */
import { DIMENSIONS, LEVELS } from './rapor-ekstra'

export interface RosterStudent {
  id: number
  nis: string
  name: string
}

export type Sheet = (string | number)[][]

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase()

const dimensionLabel = (key: string) => DIMENSIONS.find((d) => d.key === key)?.label ?? key

/** cocokkan baris dengan murid lewat NIS, lalu nama */
function findStudent(students: RosterStudent[], nis: unknown, name: unknown): RosterStudent | null {
  const byNis = students.find((s) => norm(s.nis) && norm(s.nis) === norm(nis))
  if (byNis) return byNis
  const same = students.filter((s) => norm(s.name) === norm(name))
  return same.length === 1 ? same[0] : null
}

function columns(header: unknown[], names: string[]): number[] {
  const at = names.map((n) => header.map(norm).indexOf(norm(n)))
  const missing = names.filter((_, i) => at[i] < 0)
  if (missing.length) throw new Error(`Kolom tidak ada: ${missing.join(', ')}. Gunakan format yang diunduh.`)
  return at
}

export function kokurikulerSheet(students: RosterStudent[], dimensions: string[], level: (id: number, dim: string) => number): Sheet {
  return [
    ['NIS', 'Nama', ...dimensions.map(dimensionLabel)],
    ...students.map((s) => [s.nis, s.name, ...dimensions.map((d) => level(s.id, d) || '')]),
  ]
}

/** 1/2/3 atau Berkembang/Cakap/Mahir; kosong = null (tidak diubah); lainnya undefined */
function parseLevel(v: unknown): number | null | undefined {
  const s = norm(v)
  if (!s) return null
  return LEVELS.find((l) => s === String(l.value) || s === norm(l.label))?.value
}

export function parseKokurikuler(grid: unknown[][], students: RosterStudent[], dimensions: string[]) {
  const [nisAt, nameAt, ...dimAt] = columns(grid[0] ?? [], ['NIS', 'Nama', ...dimensions.map(dimensionLabel)])
  const values = new Map<number, Record<string, number>>()
  const errors: string[] = []
  grid.slice(1).forEach((row, i) => {
    if (row.every((c) => !norm(c))) return
    const student = findStudent(students, row[nisAt], row[nameAt])
    if (!student) return void errors.push(`Baris ${i + 2}: murid "${row[nameAt]}" tidak ada di kelas ini`)
    const own: Record<string, number> = {}
    dimensions.forEach((d, j) => {
      const level = parseLevel(row[dimAt[j]])
      if (level === undefined) errors.push(`Baris ${i + 2}: isi "${row[dimAt[j]]}" bukan 1, 2, atau 3`)
      else if (level) own[d] = level
    })
    if (Object.keys(own).length) values.set(student.id, own)
  })
  return { values, errors }
}

export function ekskulSheet(students: RosterStudent[], entry: (id: number) => { ikut: boolean; keterangan: string }): Sheet {
  return [
    ['NIS', 'Nama', 'Ikut (Ya/Tidak)', 'Deskripsi'],
    ...students.map((s) => {
      const e = entry(s.id)
      return [s.nis, s.name, e.ikut ? 'Ya' : 'Tidak', e.ikut ? e.keterangan : '']
    }),
  ]
}

export function parseEkskul(grid: unknown[][], students: RosterStudent[]) {
  const [nisAt, nameAt, ikutAt, textAt] = columns(grid[0] ?? [], ['NIS', 'Nama', 'Ikut (Ya/Tidak)', 'Deskripsi'])
  const values = new Map<number, { ikut: boolean; keterangan: string }>()
  const errors: string[] = []
  grid.slice(1).forEach((row, i) => {
    if (row.every((c) => !norm(c))) return
    const student = findStudent(students, row[nisAt], row[nameAt])
    if (!student) return void errors.push(`Baris ${i + 2}: murid "${row[nameAt]}" tidak ada di kelas ini`)
    const flag = norm(row[ikutAt])
    const keterangan = String(row[textAt] ?? '').trim()
    if (flag && flag !== 'ya' && flag !== 'tidak') return void errors.push(`Baris ${i + 2}: kolom Ikut diisi Ya atau Tidak`)
    if (!flag && !keterangan) return
    values.set(student.id, { ikut: flag !== 'tidak', keterangan })
  })
  return { values, errors }
}
