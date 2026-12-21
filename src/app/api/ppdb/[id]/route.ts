import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asDateOrNull } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.status !== undefined) {
      const v = asString(b.status)
      if (!v || !['Menunggu', 'Diterima', 'Ditolak'].includes(v)) return bad('Status tidak valid')
      data.status = v
    }
    for (const k of ['fullName', 'nisn', 'birthPlace', 'previousSchool', 'address', 'parentName', 'parentPhone', 'testScore', 'notes'] as const) {
      if (b[k] !== undefined) data[k] = asString(b[k])
    }
    if (b.birthDate !== undefined) data.birthDate = asDateOrNull(b.birthDate)
    if (b.gender !== undefined) data.gender = asString(b.gender)

    const applicant = await db.ppdbApplicant.update({ where: { id }, data })
    return ok(applicant)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.ppdbApplicant.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
