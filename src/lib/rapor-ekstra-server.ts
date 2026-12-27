import { db } from '@/lib/db'
import { describeKokurikuler, parseDimensions } from '@/lib/rapor-ekstra'

/** Parameter semester dari query/body; null bila tidak sah. */
export function periodOf(year: unknown, semester: unknown) {
  if (typeof year !== 'string' || !/^\d{4}\/\d{4}$/.test(year)) return null
  if (semester !== '1' && semester !== '2') return null
  return { academicYear: year, semester: semester as string }
}

export type Period = NonNullable<ReturnType<typeof periodOf>>

export async function kokurikulerFor(classId: number, period: Period, students: { id: number; name: string }[]) {
  const kegiatan = await db.kokurikulerKegiatan.findMany({ where: { classId, ...period }, orderBy: { id: 'asc' } })
  const ids = students.map((s) => s.id)
  const [capaian, edited] = await Promise.all([
    db.kokurikulerCapaian.findMany({ where: { kegiatanId: { in: kegiatan.map((k) => k.id) }, studentId: { in: ids } } }),
    db.raporKokurikuler.findMany({ where: { studentId: { in: ids }, ...period } }),
  ])
  const list = kegiatan.map((k) => ({ id: k.id, name: k.name, dimensions: parseDimensions(k.dimensions) }))
  const perStudent = new Map(
    students.map((s) => {
      const own = capaian.filter((c) => c.studentId === s.id)
      // capaian pada dimensi yang sudah dilepas dari kegiatan tidak dihitung
      const items = list.flatMap((k) =>
        own
          .filter((c) => c.kegiatanId === k.id && k.dimensions.includes(c.dimension))
          .map((c) => ({ kegiatan: k.name, dimension: c.dimension, level: c.level }))
      )
      const auto = describeKokurikuler(s.name, items)
      const manual = edited.find((e) => e.studentId === s.id)?.deskripsi ?? null
      return [s.id, {
        capaian: Object.fromEntries(own.map((c) => [`${c.kegiatanId}:${c.dimension}`, c.level])),
        auto,
        manual,
        deskripsi: manual ?? auto,
      }]
    })
  )
  return { kegiatan: list, perStudent }
}

export async function ekskulFor(period: Period, studentIds: number[]) {
  const [master, rows] = await Promise.all([
    db.ekskul.findMany({ orderBy: { id: 'asc' } }),
    db.ekskulNilai.findMany({ where: { studentId: { in: studentIds }, ...period } }),
  ])
  const perStudent = new Map(
    studentIds.map((id) => [id, master.flatMap((m) => {
      const row = rows.find((r) => r.studentId === id && r.ekskulId === m.id)
      return row ? [{ ekskulId: m.id, name: m.name, keterangan: row.keterangan }] : []
    })])
  )
  return { master, perStudent }
}
