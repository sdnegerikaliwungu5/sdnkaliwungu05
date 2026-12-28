import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, asString, classAccessError, studentAccessError, requireUser } from '@/lib/api-helpers'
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
      select: { id: true, nis: true, name: true },
    })
    const { kegiatan, perStudent } = await kokurikulerFor(classId, period, students)
    return ok({ kegiatan, students: students.map((s) => ({ ...s, ...perStudent.get(s.id)! })) })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST { action: 'kegiatan', classId, year, semester, id?, name, dimensions }
 *        (semua: true saat menambah = untuk semua rombel)
 *      { action: 'hapus', id }
 *      { action: 'banyak', year, semester, rows: [{ studentId, capaian: {"kegiatanId:dimensi": 0..3}, deskripsi? }] }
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
      else if (b.semua) {
        if ((await requireUser(req))?.role === 'guru') return bad('Guru hanya dapat menambah kegiatan untuk kelasnya sendiri', 403)
        // rombel yang sudah punya kegiatan bernama sama dilewati
        const [rooms, same] = await Promise.all([
          db.classroom.findMany({ select: { id: true } }),
          db.kokurikulerKegiatan.findMany({ where: { name, ...period }, select: { classId: true } }),
        ])
        const has = new Set(same.map((x) => x.classId))
        const fresh = rooms.filter((r) => !has.has(r.id))
        if (fresh.length) await db.kokurikulerKegiatan.createMany({ data: fresh.map((r) => ({ ...data, ...period, classId: r.id })) })
      } else await db.kokurikulerKegiatan.create({ data: { ...data, ...period, classId } })
      return ok({ success: true })
    }

    if (b.action === 'banyak') {
      // rows: [{ studentId, capaian, deskripsi? }] — deskripsi tidak dikirim = tidak diubah
      const rows: { studentId: unknown; capaian?: Record<string, unknown>; deskripsi?: unknown }[] = Array.isArray(b.rows) ? b.rows : []
      const ids = rows.map((r) => asInt(r?.studentId)).filter((v): v is number => !!v)
      if (!ids.length || ids.length !== rows.length) return bad('Data tidak lengkap')
      const err = await studentAccessError(req, ids)
      if (err) return bad(err, 403)
      const students = new Map((await db.student.findMany({ where: { id: { in: ids } }, select: { id: true, classId: true } })).map((x) => [x.id, x.classId]))
      const kegiatan = await db.kokurikulerKegiatan.findMany({ where: period })
      for (const row of rows) {
        const studentId = asInt(row.studentId)!
        for (const k of kegiatan.filter((x) => x.classId === students.get(studentId))) {
          for (const dimension of parseDimensions(k.dimensions)) {
            const value = row.capaian?.[`${k.id}:${dimension}`]
            if (value === undefined) continue
            const level = asInt(value) ?? 0
            const key = { kegiatanId: k.id, studentId, dimension }
            if (level >= 1 && level <= 3) {
              await db.kokurikulerCapaian.upsert({
                where: { kegiatanId_studentId_dimension: key },
                update: { level },
                create: { ...key, level },
              })
            } else await db.kokurikulerCapaian.deleteMany({ where: key })
          }
        }
        if (row.deskripsi === undefined) continue
        const key = { studentId, ...period }
        const deskripsi = asString(row.deskripsi)?.slice(0, 1200)
        if (deskripsi) {
          await db.raporKokurikuler.upsert({
            where: { studentId_academicYear_semester: key },
            update: { deskripsi },
            create: { ...key, deskripsi },
          })
        } else await db.raporKokurikuler.deleteMany({ where: key })
      }
      return ok({ success: true })
    }

    return bad('Aksi tidak dikenal')
  } catch (e) {
    return handleDbError(e)
  }
}
