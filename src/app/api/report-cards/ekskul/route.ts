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
    const { master, perStudent } = await ekskulFor(period, students.map((s) => s.id))
    return ok({ master, students: students.map((s) => ({ ...s, entries: perStudent.get(s.id)! })) })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST { action: 'master', id?, name } · { action: 'hapus', id }
 *      { action: 'terapkan', ekskulId, target: 'semua'|'kelas'|'murid', classId, studentId, keterangan, timpa, year, semester }
 *      { action: 'peserta', ekskulId, year, semester, rows: [{ studentId, ikut, keterangan }] }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    // daftar ekskul berlaku untuk seluruh sekolah
    const isGuru = (await requireUser(req))?.role === 'guru'

    if (b.action === 'master') {
      const name = asString(b.name)?.slice(0, 80)
      if (!name) return bad('Nama ekstrakurikuler wajib diisi')
      const id = asInt(b.id)
      if (id && isGuru) return bad('Ganti nama dilakukan oleh staff atau operator sekolah', 403)
      const dup = await db.ekskul.findUnique({ where: { name } })
      if (dup && dup.id !== id) return bad(`"${name}" sudah ada`, 409)
      if (id) await db.ekskul.update({ where: { id }, data: { name } })
      else await db.ekskul.create({ data: { name } })
      return ok({ success: true })
    }

    if (b.action === 'hapus') {
      if (isGuru) return bad('Hapus dilakukan oleh staff atau operator sekolah', 403)
      const id = asInt(b.id) ?? 0
      await db.ekskulNilai.deleteMany({ where: { ekskulId: id } })
      await db.ekskul.deleteMany({ where: { id } })
      return ok({ success: true })
    }

    const period = periodOf(b.year, b.semester)
    if (!period) return bad('Semester tidak valid')

    if (b.action === 'terapkan') {
      const ekskul = await db.ekskul.findUnique({ where: { id: asInt(b.ekskulId) ?? 0 } })
      if (!ekskul) return bad('Pilih ekstrakurikulernya dulu')
      const keterangan = fillTemplate(asString(b.keterangan) ?? '', ekskul.name).slice(0, 500)
      if (!keterangan) return bad('Keterangan wajib diisi')

      let where: { classId?: number | { not: null }; id?: number; status: string }
      if (b.target === 'semua') {
        if (isGuru) return bad('Guru hanya dapat menerapkan ke kelasnya sendiri', 403)
        where = { status: 'Aktif', classId: { not: null } }
      } else if (b.target === 'kelas') {
        const classId = asInt(b.classId)
        if (!classId) return bad('Kelas wajib diisi')
        const err = await classAccessError(req, classId)
        if (err) return bad(err, 403)
        where = { status: 'Aktif', classId }
      } else {
        const studentId = asInt(b.studentId)
        if (!studentId) return bad('Pilih muridnya dulu')
        const err = await studentAccessError(req, [studentId])
        if (err) return bad(err, 403)
        where = { status: 'Aktif', id: studentId }
      }

      const ids = (await db.student.findMany({ where, select: { id: true } })).map((s) => s.id)
      const has = new Set(
        (await db.ekskulNilai.findMany({ where: { ekskulId: ekskul.id, ...period }, select: { studentId: true } }))
          .map((r) => r.studentId)
      )
      const fresh = ids.filter((id) => !has.has(id))
      const old = ids.filter((id) => has.has(id))
      if (fresh.length) {
        await db.ekskulNilai.createMany({ data: fresh.map((studentId) => ({ studentId, ekskulId: ekskul.id, keterangan, ...period })) })
      }
      if (b.timpa && old.length) {
        await db.ekskulNilai.updateMany({ where: { ekskulId: ekskul.id, studentId: { in: old }, ...period }, data: { keterangan } })
      }
      return ok({ ditambah: fresh.length, diganti: b.timpa ? old.length : 0 })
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
