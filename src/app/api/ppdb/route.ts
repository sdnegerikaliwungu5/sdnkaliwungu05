import { db } from '@/lib/db'
import { ppdbYearOf } from '@/lib/ppdb'
import { ok, bad, handleDbError, asString, asDateOrNull } from '@/lib/api-helpers'

/** GET /api/ppdb?q=&status= */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const status = url.searchParams.get('status') ?? ''

    const school = await db.school.findUnique({ where: { id: 'school' } })
    const activeYear = ppdbYearOf(school)
    const yearParam = url.searchParams.get('year') ?? ''
    const year = /^\d{4}\/\d{4}$/.test(yearParam) ? yearParam : activeYear
    const used = await db.ppdbApplicant.findMany({ distinct: ['academicYear'], select: { academicYear: true } })
    const years = [...new Set([activeYear, ...used.map((u) => u.academicYear).filter((y): y is string => !!y)])].sort().reverse()

    const where: Record<string, unknown> = { academicYear: year }
    if (q) {
      where.OR = [{ fullName: { contains: q } }, { regNumber: { contains: q } }, { parentName: { contains: q } }]
    }
    if (status) where.status = status

    const applicants = await db.ppdbApplicant.findMany({ where, orderBy: { registeredAt: 'desc' } })
    const summary = {
      total: applicants.length,
      diterima: applicants.filter((a) => a.status === 'Diterima').length,
      menunggu: applicants.filter((a) => a.status === 'Menunggu').length,
      ditolak: applicants.filter((a) => a.status === 'Ditolak').length,
    }
    return ok({ data: applicants, summary, year, years })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const fullName = asString(b.fullName)
    const gender = asString(b.gender)
    if (!fullName || !gender) return bad('Nama lengkap dan jenis kelamin wajib diisi')

    const count = await db.ppdbApplicant.count()
    const academicYear = ppdbYearOf(await db.school.findUnique({ where: { id: 'school' } }))
    const applicant = await db.ppdbApplicant.create({
      data: {
        regNumber: asString(b.regNumber) ?? `PPDB-${academicYear.split('/')[0]}-${String(count + 1).padStart(3, '0')}`,
        fullName,
        academicYear,
        nisn: asString(b.nisn) ?? null,
        birthPlace: asString(b.birthPlace) ?? null,
        birthDate: asDateOrNull(b.birthDate),
        gender,
        previousSchool: asString(b.previousSchool) ?? null,
        address: asString(b.address) ?? null,
        parentName: asString(b.parentName) ?? null,
        parentPhone: asString(b.parentPhone) ?? null,
        testScore: asString(b.testScore) ?? null,
        notes: asString(b.notes) ?? null,
        status: asString(b.status) ?? 'Menunggu',
        registeredAt: asDateOrNull(b.registeredAt) ?? new Date().toISOString().slice(0, 10),
      },
    })
    return ok(applicant, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
