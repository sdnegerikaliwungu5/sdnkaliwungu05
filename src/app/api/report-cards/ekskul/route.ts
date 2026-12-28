import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, asString, classAccessError, studentAccessError, requireUser } from '@/lib/api-helpers'
import { fillTemplate } from '@/lib/rapor-ekstra'
import { ekskulFor, periodOf } from '@/lib/rapor-ekstra-server'

/** GET ?classId&year&semester → master ekskul + isian tiap murid di kelas */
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
    const { master: all, perStudent } = await ekskulFor(period, students.map((s) => s.id))
    // daftar kelas ini: yang dipakai rombel tsb, ditambah yang sudah berisi peserta pada semester ini
    const linked = new Set((await db.ekskulKelas.findMany({ where: { classId } })).map((x) => x.ekskulId))
    for (const list of perStudent.values()) for (const x of list) linked.add(x.ekskulId)
    const master = all.filter((m) => linked.has(m.id))
    return ok({ master, students: students.map((s) => ({ ...s, entries: perStudent.get(s.id)! })) })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST { action: 'master', name, classId, semua } · { action: 'master', id, name } (ganti nama)
 *      { action: 'hapus', id, classId, year, semester }  (hanya untuk kelas itu)
 *      { action: 'peserta', ekskulId, year, semester, rows: [{ studentId, ikut, keterangan }] }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const isGuru = (await requireUser(req))?.role === 'guru'

    if (b.action === 'master') {
      const name = asString(b.name)?.slice(0, 80)
      if (!name) return bad('Nama ekstrakurikuler wajib diisi')
      const id = asInt(b.id)
      const dup = await db.ekskul.findUnique({ where: { name } })
      if (id) {
        // nama dipakai bersama semua rombel
        if (isGuru) return bad('Ganti nama dilakukan oleh staff atau operator sekolah', 403)
        if (dup && dup.id !== id) return bad(`"${name}" sudah ada`, 409)
        await db.ekskul.update({ where: { id }, data: { name } })
        return ok({ success: true })
      }
      let classIds: number[]
      if (b.semua) {
        if (isGuru) return bad('Guru hanya dapat menambah kegiatan untuk kelasnya sendiri', 403)
        classIds = (await db.classroom.findMany({ select: { id: true } })).map((c) => c.id)
      } else {
        const classId = asInt(b.classId)
        if (!classId) return bad('Kelas wajib diisi')
        const err = await classAccessError(req, classId)
        if (err) return bad(err, 403)
        classIds = [classId]
      }
      const ekskul = dup ?? (await db.ekskul.create({ data: { name } }))
      for (const classId of classIds) {
        const key = { ekskulId: ekskul.id, classId }
        await db.ekskulKelas.upsert({ where: { ekskulId_classId: key }, update: {}, create: key })
      }
      return ok({ success: true, id: ekskul.id })
    }

    const period = periodOf(b.year, b.semester)
    if (!period) return bad('Semester tidak valid')

    if (b.action === 'hapus') {
      const id = asInt(b.id) ?? 0
      const classId = asInt(b.classId)
      if (!classId) return bad('Kelas wajib diisi')
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
      // rapor semester lain dan kelas lain tidak disentuh
      const ids = (await db.student.findMany({ where: { classId }, select: { id: true } })).map((s) => s.id)
      await db.$transaction([
        db.ekskulNilai.deleteMany({ where: { ekskulId: id, studentId: { in: ids }, ...period } }),
        db.ekskulKelas.deleteMany({ where: { ekskulId: id, classId } }),
      ])
      const [links, entries] = await Promise.all([
        db.ekskulKelas.count({ where: { ekskulId: id } }),
        db.ekskulNilai.count({ where: { ekskulId: id } }),
      ])
      if (!links && !entries) await db.ekskul.deleteMany({ where: { id } })
      return ok({ success: true })
    }

    if (b.action === 'peserta') {
      // rows: [{ studentId, ikut, keterangan }] untuk satu ekstrakurikuler
      const ekskul = await db.ekskul.findUnique({ where: { id: asInt(b.ekskulId) ?? 0 } })
      if (!ekskul) return bad('Ekstrakurikuler tidak ditemukan', 404)
      const rows: { studentId: unknown; ikut?: unknown; keterangan?: unknown }[] = Array.isArray(b.rows) ? b.rows : []
      const ids = rows.map((r) => asInt(r?.studentId)).filter((v): v is number => !!v)
      if (!ids.length || ids.length !== rows.length) return bad('Data tidak lengkap')
      const err = await studentAccessError(req, ids)
      if (err) return bad(err, 403)
      if (rows.some((r) => r.ikut && !asString(r.keterangan))) return bad('Deskripsi peserta wajib diisi')
      await db.$transaction([
        db.ekskulNilai.deleteMany({ where: { ekskulId: ekskul.id, studentId: { in: ids }, ...period } }),
        ...rows.filter((r) => r.ikut).map((r) =>
          db.ekskulNilai.create({
            data: {
              studentId: asInt(r.studentId)!,
              ekskulId: ekskul.id,
              keterangan: fillTemplate(asString(r.keterangan)!, ekskul.name).slice(0, 500),
              ...period,
            },
          })
        ),
      ])
      return ok({ success: true })
    }

    return bad('Aksi tidak dikenal')
  } catch (e) {
    return handleDbError(e)
  }
}
