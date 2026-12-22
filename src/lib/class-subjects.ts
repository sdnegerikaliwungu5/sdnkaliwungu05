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
  return sortByIds(
    subjects.filter((s) => own.get(s.id) ?? parseLevels(s.levels).includes(room.level)),
    parseIds(room.subjectOrder)
  )
}

export function parseIds(raw: string | null | undefined): number[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : []
  } catch {
    return []
  }
}

/** Urutkan sesuai daftar id; yang tidak terdaftar tetap di belakang dengan urutan semula */
export function sortByIds<T extends { id: number }>(items: T[], ids: number[]): T[] {
  const at = (id: number) => (ids.includes(id) ? ids.indexOf(id) : ids.length)
  return [...items].sort((a, b) => at(a.id) - at(b.id))
}

export async function setClassSubject(classId: number, subjectId: number, active: boolean) {
  await db.classSubject.upsert({
    where: { classId_subjectId: { classId, subjectId } },
    update: { active },
    create: { classId, subjectId, active },
  })
}

/**
 * Ubah template mapel (default per tingkat). Nilai & TP tidak pernah dihapus:
 * rombel yang sudah punya TP/nilai pada mapel ini tetap memakainya.
 */
export async function setTemplateLevels(subjectId: number, levels: number[]) {
  const subject = await db.subject.findUnique({ where: { id: subjectId } })
  if (!subject) return null
  const removed = parseLevels(subject.levels).filter((n) => !levels.includes(n))
  if (removed.length) {
    const [rooms, own, tps, grades, tpScores] = await Promise.all([
      db.classroom.findMany({ where: { level: { in: removed } } }),
      db.classSubject.findMany({ where: { subjectId } }),
      db.learningObjective.findMany({ where: { subjectId }, select: { classId: true } }),
      db.subjectGrade.findMany({ where: { subjectId }, select: { student: { select: { classId: true } } } }),
      db.tpScore.findMany({
        where: { value: { not: null }, tp: { subjectId } },
        select: { student: { select: { classId: true } } },
      }),
    ])
    const used = new Set([...tps.map((t) => t.classId), ...[...grades, ...tpScores].map((g) => g.student.classId)])
    for (const room of rooms) {
      // rombel yang sudah diatur sendiri lewat menu Nilai tidak diubah
      if (used.has(room.id) && !own.some((o) => o.classId === room.id)) {
        await setClassSubject(room.id, subjectId, true)
      }
    }
  }
  return db.subject.update({ where: { id: subjectId }, data: { levels: levels.join(',') } })
}
