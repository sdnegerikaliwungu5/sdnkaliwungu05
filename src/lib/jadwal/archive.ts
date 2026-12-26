/**
 * Arsip jadwal. Nama mapel, kelas, dan guru ikut disimpan supaya arsip bisa dipakai lagi
 * walau id-nya sudah berbeda (tahun ajaran baru, atau diimpor dari aplikasi sekolah lain).
 */
import { z } from 'zod'
import { KOKU, buildLessons, docSchema, signature, type Doc, type Klass } from './model'
import { problemAt } from './move'

const names = z.record(z.string(), z.string().max(120))

export const archiveSchema = z.object({
  app: z.literal('arsip-jadwal'),
  name: z.string().trim().min(1).max(60),
  year: z.string().max(20),
  semester: z.string().max(4),
  doc: docSchema,
  names: z.object({ subjects: names, classes: names, teachers: names }),
})
export type Archive = z.infer<typeof archiveSchema>

export interface Current {
  classes: Klass[]
  teachers: { id: number; name: string }[]
  subjects: { id: number; name: string }[]
  classSubjects: Record<number, number[]>
}

const pairs = (list: { id: number; name: string }[]) => Object.fromEntries(list.map((x) => [x.id, x.name]))

export function makeArchive(name: string, year: string, semester: string, data: Current, doc: Doc): Archive {
  return {
    app: 'arsip-jadwal',
    name,
    year,
    semester,
    doc,
    names: { subjects: pairs(data.subjects), classes: pairs(data.classes), teachers: pairs(data.teachers) },
  }
}

/** ubah id di arsip menjadi id data sekarang (dicocokkan lewat nama) */
export function applyArchive(archive: Archive, data: Current): { doc: Doc; missing: string[] } {
  const missing = new Set<string>()
  const mapper = (kind: string, old: Record<string, string>, list: { id: number; name: string }[]) => {
    const clean = (s: string) => s.trim().toLowerCase()
    return (id: number) => {
      const name = old[id]
      if (name === undefined) return undefined
      const found = list.find((x) => clean(x.name) === clean(name))
      if (!found) missing.add(`${kind} ${name}`)
      return found?.id
    }
  }
  const subject = mapper('Mapel', archive.names.subjects, data.subjects)
  const room = mapper('Kelas', archive.names.classes, data.classes)
  const teacher = mapper('Guru', archive.names.teachers, data.teachers)
  const subjects = (ids: number[]) => ids.flatMap((id) => (id === KOKU ? [KOKU] : (subject(id) ?? [])))
  const byKey = <T,>(record: Record<string, T>, map: (key: string) => string | undefined) =>
    Object.fromEntries(
      Object.entries(record).flatMap(([key, value]) => {
        const next = map(key)
        return next === undefined ? [] : [[next, value]]
      })
    )

  const old = archive.doc.config
  const config: Doc['config'] = {
    ...old,
    jp: byKey(old.jp, (key) => {
      const [id, level] = key.split(':')
      const next = subject(Number(id))
      return next === undefined ? undefined : `${next}:${level}`
    }),
    guru: old.guru.flatMap((g) => {
      const subjectId = subject(g.subjectId)
      const teacherId = teacher(g.teacherId)
      return subjectId && teacherId ? [{ ...g, subjectId, teacherId, classIds: g.classIds.flatMap((id) => room(id) ?? []) }] : []
    }),
    teacherRules: byKey(old.teacherRules, (id) => teacher(Number(id))?.toString()),
    rooms: old.rooms.map((r) => ({ ...r, subjectIds: subjects(r.subjectIds) })),
    early: subjects(old.early),
    onDays: byKey(old.onDays, (id) => subjects([Number(id)])[0]?.toString()),
  }
  const placed = archive.doc.placed.flatMap((p) => {
    const classId = room(p.classId)
    const subjectId = subjects([p.subjectId])[0]
    return classId === undefined || subjectId === undefined ? [] : [{ ...p, id: `${classId}-${p.day}-${p.jp}`, classId, subjectId }]
  })

  // jadwal dianggap masih pas hanya bila jumlah JP tiap mapel sama dan tidak ada bentrok
  const lessons = buildLessons(config, data.classes, data.classSubjects)
  const got = new Map<string, number>()
  for (const p of placed) got.set(`${p.classId}:${p.subjectId}`, (got.get(`${p.classId}:${p.subjectId}`) ?? 0) + p.n)
  const ctx = { config, classes: data.classes, lessons, teacherNames: {} }
  const fits =
    !missing.size &&
    got.size === lessons.filter((l) => l.jp).length &&
    lessons.every((l) => !l.jp || got.get(`${l.classId}:${l.subjectId}`) === l.jp) &&
    placed.every((p) => !problemAt(ctx, p, placed))
  return { doc: { config, placed, sig: fits ? signature(config, lessons) : '' }, missing: [...missing] }
}
