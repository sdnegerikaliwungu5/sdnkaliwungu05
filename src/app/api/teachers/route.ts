import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, requireUser } from '@/lib/api-helpers'
import { parseClassIds, setHomeroom } from '@/lib/homeroom'

/** GET /api/teachers?q=&status= | all=1 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const status = url.searchParams.get('status') ?? ''
    const all = url.searchParams.get('all') === '1'
    const page = Math.max(1, asInt(url.searchParams.get('page')) ?? 1)
    const perPage = Math.min(100, Math.max(1, asInt(url.searchParams.get('perPage')) ?? 12))

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { nip: { contains: q } },
        { subject: { contains: q } },
        { position: { contains: q } },
      ]
    }
    if (status) where.status = status

    const [total, teachers] = await Promise.all([
      db.teacher.count({ where }),
      db.teacher.findMany({
        where,
        orderBy: { name: 'asc' },
        include: { classrooms: { select: { id: true, name: true }, orderBy: { name: 'asc' } } },
        ...(all ? {} : { skip: (page - 1) * perPage, take: perPage }),
      }),
    ])
    return ok({
      data: teachers,
      total,
      page: all ? 1 : page,
      perPage: all ? total : perPage,
      totalPages: all ? 1 : Math.max(1, Math.ceil(total / perPage)),
    })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const name = asString(b.name)
    const nip = asString(b.nip)
    const gender = asString(b.gender)
    if (!name || !gender) return bad('Nama dan jenis kelamin wajib diisi')

    const classIds = parseClassIds(b.homeroomClassIds)
    if (classIds && (await requireUser(req))?.role === 'guru') {
      return bad('Hanya admin/operator yang dapat mengatur wali kelas', 403)
    }

    const teacher = await db.teacher.create({
      data: {
        name,
        nip: nip ?? null, // NULL (bukan "") agar aturan unik tidak bentrok
        gender,
        position: asString(b.position) ?? 'Guru',
        subject: asString(b.subject) ?? '',
        status: asString(b.status) ?? 'Aktif',
        birthPlace: asString(b.birthPlace) ?? null,
        birthDate: asString(b.birthDate) ?? null,
        address: asString(b.address) ?? null,
        phone: asString(b.phone) ?? null,
        email: asString(b.email) ?? null,
        joinYear: asInt(b.joinYear),
      },
    })
    if (classIds) await setHomeroom(teacher.id, classIds)
    return ok(teacher, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
