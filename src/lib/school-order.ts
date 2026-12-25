import { db } from '@/lib/db'
import { assignNumber, numberItems } from '@/lib/subject-order'

/** Beri nomor urut pada mapel template (modul Jadwal Pelajaran) */
export async function setSchoolNumber(academicYear: string, id: number, n: number, isNew = false) {
  const all = await db.subject.findMany({ where: { academicYear }, orderBy: [{ order: 'asc' }, { id: 'asc' }] })
  const template = all.filter((s) => s.id === id || s.levels !== '')
  const numbers = assignNumber(numberItems(isNew ? template.filter((s) => s.id !== id) : template), id, n)
  await db.$transaction(
    [...numbers].map(([subjectId, order]) => db.subject.update({ where: { id: subjectId }, data: { order } }))
  )
}
