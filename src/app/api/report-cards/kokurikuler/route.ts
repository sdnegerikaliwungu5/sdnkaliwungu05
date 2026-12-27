import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, asString, classAccessError, studentAccessError } from '@/lib/api-helpers'
import { parseDimensions } from '@/lib/rapor-ekstra'
import { kokurikulerFor, periodOf } from '@/lib/rapor-ekstra-server'

/** GET ?classId&year&semester → kegiatan kelas + capaian & deskripsi tiap murid */
export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams
    const classId = asInt(q.get('classId'))
    const period = periodOf(q.get('year'), q.get('semester'))
    if (!classId || !period) return bad('Kelas dan semester wajib diisi')
    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)
    const students = await db.student.findMany({
      where: { classId, status: 'Aktif' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    })
    const { kegiatan, perStudent } = await kokurikulerFor(classId, period, students)
    return ok({ kegiatan, students: students.map((s) => ({ ...s, ...perStudent.get(s.id)! })) })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST { action: 'kegiatan', classId, year, semester, id?, name, dimensions }
 *      { action: 'hapus', id }
 *      { action: 'murid', studentId, year, semester, capaian: {"kegiatanId:dimensi": 0..3}, deskripsi: string|null }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()

    if (b.action === 'hapus') {
      const row = await db.kokurikulerKegiatan.findUnique({ where: { id: asInt(b.id) ?? 0 } })
      if (!row) return bad('Kegiatan tidak ditemukan', 404)
      const err = await classAccessError(req, row.classId)
      if (err) return bad(err, 403)
      await db.kokurikulerCapaian.deleteMany({ where: { kegiatanId: row.id } })
      await db.kokurikulerKegiatan.delete({ where: { id: row.id } })
      return ok({ success: true })
    }

    const period = periodOf(b.year, b.semester)
    if (!period) return bad('Semester tidak valid')

    if (b.action === 'kegiatan') {
      const name = asString(b.name)?.slice(0, 100)
      const dimensions = parseDimensions(b.dimensions)
      if (!name) return bad('Nama kegiatan wajib diisi')
      if (!dimensions.length) return bad('Pilih minimal satu dimensi')
      const data = { name, dimensions: JSON.stringify(dimensions) }
      const id = asInt(b.id)
      const row = id ? await db.kokurikulerKegiatan.findUnique({ where: { id } }) : null
      if (id && !row) return bad('Kegiatan tidak ditemukan', 404)
      const classId = row?.classId ?? asInt(b.classId)
      if (!classId) return bad('Kelas wajib diisi')
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
      if (row) await db.kokurikulerKegiatan.update({ where: { id: row.id }, data })
      else await db.kokurikulerKegiatan.create({ data: { ...data, ...period, classId } })
      return ok({ success: true })
    }

    if (b.action === 'murid') {
      const studentId = asInt(b.studentId)
      const student = studentId ? await db.student.findUnique({ where: { id: studentId } }) : null
      if (!student?.classId) return bad('Murid tidak ditemukan', 404)
      const err = await studentAccessError(req, [student.id])
      if (err) return bad(err, 403)
      const kegiatan = await db.kokurikulerKegiatan.findMany({ where: { classId: student.classId, ...period } })
      for (const k of kegiatan) {
        for (const dimension of parseDimensions(k.dimensions)) {
          const value = b.capaian?.[`${k.id}:${dimension}`]
          if (value === undefined) continue
          const level = asInt(value) ?? 0
          const key = { kegiatanId: k.id, studentId: student.id, dimension }
          if (level >= 1 && level <= 3) {
            await db.kokurikulerCapaian.upsert({
              where: { kegiatanId_studentId_dimension: key },
              update: { level },
              create: { ...key, level },
            })
          } else await db.kokurikulerCapaian.deleteMany({ where: key })
        }
      }
      const key = { studentId: student.id, ...period }
      const deskripsi = asString(b.deskripsi)?.slice(0, 1200)
      if (deskripsi) {
        await db.raporKokurikuler.upsert({
          where: { studentId_academicYear_semester: key },
          update: { deskripsi },
          create: { ...key, deskripsi },
        })
      } else await db.raporKokurikuler.deleteMany({ where: key })
      return ok({ success: true })
    }

    return bad('Aksi tidak dikenal')
  } catch (e) {
    return handleDbError(e)
  }
}
