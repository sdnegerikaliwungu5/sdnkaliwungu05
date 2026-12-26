/** Mata pelajaran dikelola dari modul Jadwal; daftar yang sama dipakai modul Nilai. */
import { db } from '@/lib/db'
import { ok, bad, notFound, asString, asInt, handleDbError } from '@/lib/api-helpers'
import { parseLevels } from '@/lib/class-subjects'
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

const roomsAt = async (levels: number[]) =>
  (await db.classroom.findMany({ where: { level: { in: levels } }, select: { id: true } })).map((r) => r.id)

/**
 * Data modul Nilai milik satu mapel: TP, nilai per TP, ASTS & ASAS. Tanpa rooms = semua kelas.
 * Riwayat Buku Induk (GradeRecord) dan Arsip Buku Daftar Nilai (ArsipNilai) sengaja tidak pernah disentuh.
 */
function nilaiWhere(subjectId: number, rooms?: number[]) {
  return {
    tp: { subjectId, ...(rooms ? { classId: { in: rooms } } : {}) },
    sumatif: { subjectId, ...(rooms ? { student: { classId: { in: rooms } } } : {}) },
  }
}

async function countNilai(subjectId: number, rooms?: number[]) {
  const where = nilaiWhere(subjectId, rooms)
  const [tps, sumatif, scores] = await Promise.all([
    db.learningObjective.count({ where: where.tp }),
    db.subjectGrade.count({ where: { ...where.sumatif, OR: [{ sts: { not: null } }, { sas: { not: null } }] } }),
    db.tpScore.count({ where: { value: { not: null }, tp: where.tp } }),
  ])
  return { tps, grades: sumatif + scores }
}

function deleteNilai(subjectId: number, rooms?: number[]) {
  const where = nilaiWhere(subjectId, rooms)
  return [
    db.tpScore.deleteMany({ where: { tp: where.tp } }),
    db.learningObjective.deleteMany({ where: where.tp }),
    db.subjectGrade.deleteMany({ where: where.sumatif }),
  ]
}

/** GET ?id[&levels=1,2] — sudah dipakai menilai atau belum, untuk menentukan jenis konfirmasi */
export async function GET(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const params = new URL(req.url).searchParams
    const subjectId = asInt(params.get('id'))
    if (!subjectId) return notFound('Mata pelajaran')
    const levels = params.get('levels')
    return ok(await countNilai(subjectId, levels ? await roomsAt(parseLevels(levels)) : undefined))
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
      const removed = before.filter((n) => !levels.includes(n))
      const update = () => db.subject.update({ where: { id: subject.id }, data: { levels: levels.join(',') } })
      if (removed.length) {
        const rooms = await roomsAt(removed)
        const used = await countNilai(subject.id, rooms)
        if (used.tps + used.grades > 0 && b.deleteData !== true) {
          return bad('Kelas ini sudah punya TP atau nilai. Muat ulang lalu konfirmasi penghapusannya.', 409)
        }
        await db.$transaction([
          update(),
          db.classSubject.deleteMany({ where: { subjectId: subject.id, classId: { in: rooms } } }),
          ...deleteNilai(subject.id, rooms),
        ])
      } else await update()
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
      ...deleteNilai(subject.id),
    ])
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
