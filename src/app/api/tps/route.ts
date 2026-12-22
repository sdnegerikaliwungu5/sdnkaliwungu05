import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, classAccessError } from '@/lib/api-helpers'
import { tpInPeriod, tpPeriod } from '@/lib/tp-period'

/**
 * POST /api/tps — { subjectId, title } → tambah TP (tujuan pembelajaran) baru.
 * Kolom sumatif di daftar nilai otomatis bertambah setelah TP dibuat.
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const subjectId = asInt(b.subjectId)
    const title = asString(b.title)
    const classId = asInt(b.classId)
    if (!classId) return bad('classId wajib diisi')
    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)
    if (!subjectId) return bad('subjectId wajib diisi')
    if (!title) return bad('Deskripsi TP wajib diisi')
    if (title.length > 200) return bad('Deskripsi TP terlalu panjang (maks. 200 karakter)')

    const subject = await db.subject.findUnique({ where: { id: subjectId } })
    if (!subject) return bad('Mata pelajaran tidak ditemukan', 404)

    const school = await db.school.findUnique({ where: { id: 'school' } })
    const year = school?.academicYear ?? '2025/2026'
    const semester = school?.semester ?? '1'
    const last = await db.learningObjective.findFirst({
      where: { subjectId, classId, ...tpInPeriod(year, semester) },
      orderBy: { order: 'desc' },
      select: { order: true },
    })
    const tp = await db.learningObjective.create({
      data: { subjectId, classId, title, order: (last?.order ?? -1) + 1, period: tpPeriod(year, semester) },
    })
    return ok(tp)
  } catch (e) {
    return handleDbError(e)
  }
}
