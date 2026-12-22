import { db } from '@/lib/db'

/** Mapel per rombel = default tingkat (diatur di Buku Induk) + pengecualian rombel. */

export function parseLevels(levels: string | null): number[] {
  return levels === null ? [1, 2, 3, 4, 5, 6] : levels.split(',').filter(Boolean).map(Number)
}

export async function subjectsForClass(classId: number, academicYear: string) {
  const [room, subjects, overrides] = await Promise.all([
    db.classroom.findUnique({ where: { id: classId } }),
    db.subject.findMany({ where: { academicYear }, orderBy: [{ order: 'asc' }, { id: 'asc' }] }),
    db.classSubject.findMany({ where: { classId } }),
  ])
  if (!room) return []
  const own = new Map(overrides.map((o) => [o.subjectId, o.active]))
  return subjects.filter((s) => own.get(s.id) ?? parseLevels(s.levels).includes(room.level))
}

export async function setClassSubject(classId: number, subjectId: number, active: boolean) {
  await db.classSubject.upsert({
    where: { classId_subjectId: { classId, subjectId } },
    update: { active },
    create: { classId, subjectId, active },
  })
}
