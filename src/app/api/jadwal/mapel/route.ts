/** Mata pelajaran dikelola dari modul Jadwal; daftar yang sama dipakai modul Nilai. */
import { db } from '@/lib/db'
import { ok, bad, notFound, asString, asInt, handleDbError } from '@/lib/api-helpers'
import { parseLevels, setTemplateLevels } from '@/lib/class-subjects'
import { canSchedule } from '../access'

const DENIED = 'Anda tidak punya akses ke jadwal'
const cleanLevels = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => n >= 1 && n <= 6))].sort() : null

async function currentYear() {
  return (await db.school.findFirst())?.academicYear || '2025/2026'
}

async function findByName(name: string, year: string, except?: number) {
  const all = await db.subject.findMany({ where: { academicYear: year } })
  return all.find((s) => s.id !== except && s.name.trim().toLowerCase() === name.toLowerCase())
}

/** tingkat yang baru dicentang berlaku untuk semua rombelnya */
async function applyAdded(subjectId: number, added: number[]) {
  if (!added.length) return
  const rooms = await db.classroom.findMany({ where: { level: { in: added } }, select: { id: true } })
  await db.classSubject.deleteMany({ where: { subjectId, classId: { in: rooms.map((r) => r.id) } } })
}

/** GET ?id — sudah dipakai menilai atau belum, untuk menentukan jenis konfirmasi hapus */
export async function GET(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const subjectId = asInt(new URL(req.url).searchParams.get('id'))
    if (!subjectId) return notFound('Mata pelajaran')
    const scored = { OR: [{ sts: { not: null } }, { sas: { not: null } }] }
    const [tps, sumatif, scores] = await Promise.all([
      db.learningObjective.count({ where: { subjectId } }),
      db.subjectGrade.count({ where: { subjectId, ...scored } }),
      db.tpScore.count({ where: { value: { not: null }, tp: { subjectId } } }),
    ])
    return ok({ tps, grades: sumatif + scores })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const b = await req.json()
    const name = asString(b.name)?.slice(0, 60)
    const levels = cleanLevels(b.levels)
    if (!name || !levels?.length) return bad('Isi nama mata pelajaran dan pilih minimal satu kelas')
    const year = await currentYear()
    const same = await findByName(name, year)
    if (same && parseLevels(same.levels).length) return bad(`"${same.name}" sudah ada di daftar`, 409)
    const last = await db.subject.aggregate({ where: { academicYear: year }, _max: { order: true } })
    const order = (last._max.order ?? 0) + 1
    const row = same
      ? await db.subject.update({ where: { id: same.id }, data: { levels: levels.join(','), order } })
      : await db.subject.create({ data: { name, academicYear: year, order, levels: levels.join(',') } })
    await applyAdded(row.id, levels)
    return ok({ id: row.id }, 201)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function PATCH(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const b = await req.json()
    const id = asInt(b.id)
    const subject = id ? await db.subject.findUnique({ where: { id } }) : null
    if (!subject) return notFound('Mata pelajaran')
    const name = asString(b.name)?.slice(0, 60)
    if (name && name !== subject.name) {
      if (await findByName(name, subject.academicYear, subject.id)) return bad(`"${name}" sudah ada di daftar`, 409)
      await db.subject.update({ where: { id: subject.id }, data: { name } })
    }
    const levels = cleanLevels(b.levels)
    if (levels) {
      const before = parseLevels(subject.levels)
      await setTemplateLevels(subject.id, levels)
      await applyAdded(subject.id, levels.filter((n) => !before.includes(n)))
    }
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}

/** PUT {ids} — urutan baru (drag n drop), berlaku untuk semua kelas */
export async function PUT(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const b = await req.json()
    const ids = Array.isArray(b.ids) ? b.ids.map(Number).filter((n: number) => Number.isInteger(n) && n > 0) : []
    if (!ids.length) return bad('Urutan tidak sah')
    await db.$transaction([
      ...ids.map((id: number, i: number) => db.subject.updateMany({ where: { id }, data: { order: i + 1 } })),
      db.classroom.updateMany({ data: { subjectOrder: null } }),
    ])
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * DELETE ?id — hilangkan dari semua kelas beserta TP dan nilai proses di modul Nilai.
 * Baris mapelnya disimpan karena riwayat nilai rapor di Buku Induk merujuk ke sana.
 */
export async function DELETE(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const id = asInt(new URL(req.url).searchParams.get('id'))
    const subject = id ? await db.subject.findUnique({ where: { id } }) : null
    if (!subject) return notFound('Mata pelajaran')
    await db.$transaction([
      db.subject.update({ where: { id: subject.id }, data: { levels: '' } }),
      db.classSubject.deleteMany({ where: { subjectId: subject.id } }),
      db.tpScore.deleteMany({ where: { tp: { subjectId: subject.id } } }),
      db.learningObjective.deleteMany({ where: { subjectId: subject.id } }),
      db.subjectGrade.deleteMany({ where: { subjectId: subject.id } }),
    ])
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
