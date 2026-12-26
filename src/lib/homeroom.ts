import { db } from '@/lib/db'

/** Jadikan guru wali kelas hanya untuk daftar rombel ini (dipakai tanda tangan rapor). */
export async function setHomeroom(teacherId: number, classIds: number[]) {
  await db.classroom.updateMany({
    where: { homeroomTeacherId: teacherId, id: { notIn: classIds } },
    data: { homeroomTeacherId: null },
  })
  if (classIds.length) {
    await db.classroom.updateMany({ where: { id: { in: classIds } }, data: { homeroomTeacherId: teacherId } })
  }
}

/** `undefined` = tidak diubah */
export function parseClassIds(v: unknown): number[] | undefined {
  if (!Array.isArray(v)) return undefined
  return [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
}
