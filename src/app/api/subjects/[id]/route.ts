import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseId, asString, asInt, classAccessError, requireUser } from '@/lib/api-helpers'
import { setClassSubject } from '@/lib/class-subjects'

type Ctx = { params: Promise<{ id: string }> }

/** PATCH /api/subjects/[id] — { name } → ubah nama mata pelajaran */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    // nama, kelompok, dan kelas default hanya diatur dari Buku Induk, bukan oleh guru
    if ((await requireUser(req))?.role === 'guru') {
      return bad('Nama mata pelajaran hanya dapat diubah dari Buku Induk', 403)
    }
    const b = await req.json()

    // default tingkat (diatur di Buku Induk)
    if (Array.isArray(b.levels)) {
      const levels = [1, 2, 3, 4, 5, 6].filter((n) => b.levels.includes(n))
      if (!(await db.subject.findUnique({ where: { id } }))) return bad('Mata pelajaran tidak ditemukan', 404)
      return ok(await db.subject.update({ where: { id }, data: { levels: levels.join(',') } }))
    }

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
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')

    // ?classId= → hanya lepas dari kelas itu; TP & nilai tetap tersimpan
    const classId = asInt(new URL(req.url).searchParams.get('classId'))
    if (classId) {
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
      if (!(await db.subject.findUnique({ where: { id } }))) return bad('Mata pelajaran tidak ditemukan', 404)
      await setClassSubject(classId, id, false)
      return ok({ success: true, deleted: { tp: 0, nilai: 0 } })
    }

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
