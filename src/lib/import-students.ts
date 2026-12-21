import { db } from '@/lib/db'
import { cellStr, parseClassLevel } from '@/lib/import-normalize'

/** Pembantu import: siswa/rombel yang belum ada dibuat otomatis. */

const TEMP_PREFIX = 'SEMENTARA-'

const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

/** NIS sementara untuk siswa yang datanya belum punya NIS */
export async function nextTempNis(): Promise<string> {
  const list = await db.student.findMany({ where: { nis: { startsWith: TEMP_PREFIX } }, select: { nis: true } })
  const max = list.reduce((m, s) => Math.max(m, Number(s.nis.slice(TEMP_PREFIX.length)) || 0), 0)
  return `${TEMP_PREFIX}${String(max + 1).padStart(4, '0')}`
}

/** Cari siswa lewat nama (untuk baris tanpa NIS); classId mempersempit bila nama kembar */
export async function findStudentsByName(name: string, classId?: number | null) {
  const target = cleanName(name)
  const all = await db.student.findMany()
  const same = all.filter((s) => cleanName(s.name) === target)
  if (classId) {
    const inClass = same.filter((s) => s.classId === classId)
    if (inClass.length) return inClass
    return same.filter((s) => !s.classId)
  }
  return same
}

/** 'Kelas 2A' / '2A' / 'II' → rombel; dibuat bila belum ada. null = tidak dikenali */
export async function resolveClassroom(value: unknown): Promise<{ id: number; name: string } | null> {
  const name = cellStr(value).replace(/^kelas\s*/i, '').trim()
  if (!name) return null
  const all = await db.classroom.findMany({ orderBy: { name: 'asc' } })
  const exact = all.find((c) => c.name.toLowerCase() === name.toLowerCase())
  if (exact) return exact
  const level = parseClassLevel(name)
  if (!level) return null
  // hanya tingkat ("2" / "II") → pakai rombel pertama di tingkat itu
  const onlyLevel = /^([1-6]|i|ii|iii|iv|v|vi)$/i.test(name)
  if (onlyLevel) {
    const first = all.find((c) => c.level === level)
    if (first) return first
  }
  return db.classroom.create({ data: { name: onlyLevel ? String(level) : name.toUpperCase(), level } })
}
