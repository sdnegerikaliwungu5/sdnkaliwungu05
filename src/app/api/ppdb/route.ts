import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asDateOrNull } from '@/lib/api-helpers'

/** GET /api/ppdb?q=&status= */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const status = url.searchParams.get('status') ?? ''

    const where: Record<string, unknown> = {}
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
    return ok({ data: applicants, summary })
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
    const year = new Date().getFullYear() + 1
    const applicant = await db.ppdbApplicant.create({
      data: {
        regNumber: asString(b.regNumber) ?? `PPDB-${year}-${String(count + 1).padStart(3, '0')}`,
        fullName,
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
