import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString } from '@/lib/api-helpers'

type Ctx = { params: Promise<{ id: string }> }

/** PATCH /api/subjects/[id] — { name } → ubah nama mata pelajaran */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()
    const name = asString(b.name)
    if (!name) return bad('Nama mata pelajaran wajib diisi')
    if (name.length > 80) return bad('Nama mata pelajaran terlalu panjang (maks. 80 karakter)')

    const existing = await db.subject.findUnique({ where: { id } })
    if (!existing) return bad('Mata pelajaran tidak ditemukan', 404)

    const dup = await db.subject.findUnique({ where: { name_academicYear: { name, academicYear: existing.academicYear } } })
    if (dup && dup.id !== id) return bad(`Mata pelajaran "${name}" sudah ada di TA ${existing.academicYear}`, 409)

    const data: { name: string; category?: string } = { name }
    if (b.category !== undefined) data.category = b.category === 'mulok' ? 'mulok' : 'wajib'

    const subject = await db.subject.update({ where: { id }, data })
    return ok(subject)
  } catch (e) {
    return handleDbError(e)
  }
}

/** DELETE /api/subjects/[id] — hapus mapel + seluruh TP, nilai, dan riwayat terkait (cascade) */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')

    const subject = await db.subject.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            objectives: true,
            subjectGrades: true,
            gradeRecords: true,
          },
        },
      },
    })
    if (!subject) return bad('Mata pelajaran tidak ditemukan', 404)

    await db.subject.delete({ where: { id } })
    return ok({
      success: true,
      deleted: {
        tp: subject._count.objectives,
        nilai: subject._count.subjectGrades,
        riwayat: subject._count.gradeRecords,
      },
    })
  } catch (e) {
    return handleDbError(e)
  }
}
