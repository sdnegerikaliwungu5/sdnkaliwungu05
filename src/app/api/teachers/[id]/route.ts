import { db } from '@/lib/db'
import { ok, bad, notFound, handleDbError, parseId, asString, asInt, requireUser } from '@/lib/api-helpers'
import { parseClassIds, setHomeroom } from '@/lib/homeroom'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const data: Record<string, unknown> = {}
    if (b.name !== undefined) {
      const v = asString(b.name)
      if (!v) return bad('Nama wajib diisi')
      data.name = v
    }
    if (b.nip !== undefined) {
      data.nip = asString(b.nip) ?? null
    }
    for (const k of ['gender', 'position', 'subject', 'status', 'birthPlace', 'birthDate', 'address', 'phone', 'email'] as const) {
      if (b[k] !== undefined) data[k] = asString(b[k]) ?? null
    }
    if (b.joinYear !== undefined) data.joinYear = asInt(b.joinYear)

    const classIds = parseClassIds(b.homeroomClassIds)
    if (classIds && (await requireUser(req))?.role === 'guru') {
      return bad('Hanya admin/operator yang dapat mengatur wali kelas', 403)
    }

    const teacher = await db.teacher.update({ where: { id }, data })
    if (classIds) await setHomeroom(id, classIds)
    return ok(teacher)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    // detach homeroom assignments first
    await db.classroom.updateMany({ where: { homeroomTeacherId: id }, data: { homeroomTeacherId: null } })
    await db.teacher.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const teacher = await db.teacher.findUnique({
      where: { id },
      include: { classrooms: { select: { id: true, name: true } } },
    })
    if (!teacher) return notFound('Guru')
    return ok(teacher)
  } catch (e) {
    return handleDbError(e)
  }
}
