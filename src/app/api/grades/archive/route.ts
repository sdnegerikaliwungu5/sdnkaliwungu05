import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, requireUser, allowedClassIdsForUser } from '@/lib/api-helpers'

/**
 * GET /api/grades/archive        → daftar arsip (tanpa baris nilai)
 * GET /api/grades/archive?id=N   → satu lembar daftar nilai
 */
export async function GET(req: Request) {
  try {
    const allowed = allowedClassIdsForUser(await requireUser(req))
    const id = asInt(new URL(req.url).searchParams.get('id'))

    if (id) {
      const sheet = await db.arsipNilai.findUnique({ where: { id } })
      if (!sheet) return bad('Arsip tidak ditemukan', 404)
      if (allowed !== null && !allowed.includes(sheet.classId)) return bad('Anda tidak mengampu kelas ini', 403)
      return ok({ ...sheet, tps: JSON.parse(sheet.tps), rows: JSON.parse(sheet.rows) })
    }

    return ok(
      await db.arsipNilai.findMany({
        where: allowed === null ? undefined : { classId: { in: allowed } },
        orderBy: [{ academicYear: 'desc' }, { semester: 'desc' }, { classLevel: 'asc' }, { className: 'asc' }, { order: 'asc' }],
        select: { id: true, academicYear: true, semester: true, classId: true, className: true, subjectName: true },
      })
    )
  } catch (e) {
    return handleDbError(e)
  }
}
