import { db } from '@/lib/db'
import { ok, bad, notFound, handleDbError, parseId, asString, asInt, asPhotoUrl, asIjazahScores, parseClassProgressInput } from '@/lib/api-helpers'
import { normalizeStatus } from '@/lib/import-normalize'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/students/[id] — detail lengkap + riwayat akademik + kehadiran + kemajuan kelas */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const student = await db.student.findUnique({
      where: { id },
      include: {
        classroom: { select: { id: true, name: true, level: true } },
        gradeRecords: {
          include: { subject: { select: { id: true, name: true, order: true } } },
        },
        semAttendance: true,
        classProgress: { orderBy: { classLevel: 'asc' } },
      },
    })
    if (!student) return notFound('Siswa')
    return ok(student)
  } catch (e) {
    return handleDbError(e)
  }
}

/** PATCH /api/students/[id] */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    const b = await req.json()

    const existing = await db.student.findUnique({ where: { id } })
    if (!existing) return notFound('Siswa')

    const data: Record<string, unknown> = {}
    if (b.name !== undefined) {
      const v = asString(b.name)
      if (!v) return bad('Nama wajib diisi')
      data.name = v
    }
    if (b.nis !== undefined) {
      const v = asString(b.nis)
      if (!v) return bad('NIS wajib diisi')
      if (v !== existing.nis) {
        const dup = await db.student.findUnique({ where: { nis: v } })
        if (dup) return bad(`NIS ${v} sudah dipakai oleh ${dup.name}`, 409)
      }
      data.nis = v
    }
    for (const k of [
      'nisn', 'gender', 'birthPlace', 'birthDate', 'address', 'fatherName', 'motherName', 'guardianName', 'parentName', 'parentPhone', 'nextSchool', 'transferSchool',
      // Formulir Buku Induk A–D
      'religion', 'nationality', 'fatherEducation', 'fatherAddress', 'motherEducation', 'motherAddress',
      'guardianRelation', 'guardianEducation', 'guardianJob', 'entryType', 'prevOrigin', 'prevSchoolName',
      'prevSchoolAddress', 'prevTransferSchool', 'entryDate', 'transferAcceptDate', 'ijazahNumber',
    ] as const) {
      if (b[k] !== undefined) data[k] = asString(b[k]) ?? null
    }
    if (b.status !== undefined) {
      const v = normalizeStatus(b.status)
      if (!v) return bad('Status tidak valid (pilih Aktif, Lulus, atau Mutasi)')
      data.status = v
    }
    if (b.classId !== undefined) data.classId = asInt(b.classId)
    if (b.graduateYear !== undefined) data.graduateYear = asInt(b.graduateYear)
    if (b.transferYear !== undefined) data.transferYear = asInt(b.transferYear)
    for (const k of ['siblings', 'prevTransferClass', 'entryClass', 'transferFromClass', 'transferAcceptClass'] as const) {
      if (b[k] !== undefined) data[k] = asInt(b[k])
    }
    // pas foto: string data URL | '' (hapus) — nilai tidak valid ditolak
    if (b.photo !== undefined) {
      const photo = asPhotoUrl(b.photo)
      if (photo === undefined && b.photo !== null && b.photo !== '') {
        return bad('Format pas foto tidak valid (gunakan JPG/PNG, maks. ±500KB)')
      }
      data.photo = photo ?? null
    }
    // nilai ijazah (JSON mapel → skor)
    if (b.ijazahScores !== undefined) {
      const scores = asIjazahScores(b.ijazahScores)
      if (scores === undefined) return bad('Format nilai ijazah tidak valid')
      data.ijazahScores = scores
    }

    const student = await db.student.update({
      where: { id },
      data,
      include: { classroom: { select: { id: true, name: true, level: true } } },
    })

    // Seksi E — kemajuan kelas: entri tanpa hasil → hapus, ada hasil → simpan
    const progress = parseClassProgressInput(b.classProgress)
    if (progress) {
      const ops = progress.map((p) =>
        p.result
          ? db.classProgress.upsert({
              where: { studentId_classLevel: { studentId: id, classLevel: p.classLevel } },
              update: { academicYear: p.academicYear, result: p.result, decisionDate: p.decisionDate },
              create: { studentId: id, ...p },
            })
          : db.classProgress.deleteMany({ where: { studentId: id, classLevel: p.classLevel } })
      )
      await db.$transaction(ops)
    }

    return ok(student)
  } catch (e) {
    return handleDbError(e)
  }
}

/** DELETE /api/students/[id] — hapus beserta seluruh riwayat (cascade) */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id)
    if (!id) return bad('ID tidak valid')
    await db.student.delete({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
