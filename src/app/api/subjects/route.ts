import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString } from '@/lib/api-helpers'

/**
 * GET /api/subjects?year= — mata pelajaran suatu tahun pelajaran
 * (default: tahun pelajaran berjalan dari profil sekolah)
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const yearParam = url.searchParams.get('year')?.trim()
    const school = await db.school.findUnique({ where: { id: 'school' }, select: { academicYear: true } })
    const academicYear = yearParam && /^\d{4}\/\d{4}$/.test(yearParam) ? yearParam : school?.academicYear ?? '2025/2026'

    const subjects = await db.subject.findMany({
      where: { academicYear },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { objectives: true, gradeRecords: true, subjectGrades: true } } },
    })
    return ok(
      subjects.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        academicYear: s.academicYear,
        order: s.order,
        tpCount: s._count.objectives,
        gradeCount: s._count.gradeRecords,
        sgCount: s._count.subjectGrades,
      }))
    )
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/subjects — { name, year? } → tambah mapel (default TA berjalan) */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const name = asString(b.name)
    if (!name) return bad('Nama mata pelajaran wajib diisi')
    if (name.length > 80) return bad('Nama mata pelajaran terlalu panjang (maks. 80 karakter)')

    const school = await db.school.findUnique({ where: { id: 'school' }, select: { academicYear: true } })
    const academicYear =
      typeof b.year === 'string' && /^\d{4}\/\d{4}$/.test(b.year) ? b.year : school?.academicYear ?? '2025/2026'

    const dup = await db.subject.findUnique({ where: { name_academicYear: { name, academicYear } } })
    if (dup) return bad(`Mata pelajaran "${name}" sudah ada di TA ${academicYear}`, 409)

    const category = b.category === 'mulok' ? 'mulok' : 'wajib'

    const last = await db.subject.findFirst({
      where: { academicYear },
      orderBy: { order: 'desc' },
      select: { order: true },
    })
    const subject = await db.subject.create({ data: { name, academicYear, category, order: (last?.order ?? -1) + 1 } })
    return ok(subject, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
