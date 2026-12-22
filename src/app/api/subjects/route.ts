import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, classAccessError } from '@/lib/api-helpers'
import { parseLevels, setClassSubject, subjectsForClass } from '@/lib/class-subjects'
import { tpInPeriod } from '@/lib/tp-period'
import { setSchoolNumber } from '@/lib/school-order'
import { numberItems } from '@/lib/subject-order'

/**
 * GET /api/subjects?year= — mata pelajaran suatu tahun pelajaran
 * (default: tahun pelajaran berjalan dari profil sekolah)
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const yearParam = url.searchParams.get('year')?.trim()
    const school = await db.school.findUnique({ where: { id: 'school' }, select: { academicYear: true, semester: true } })
    const academicYear = yearParam && /^\d{4}\/\d{4}$/.test(yearParam) ? yearParam : school?.academicYear ?? '2025/2026'

    const classId = asInt(url.searchParams.get('classId'))
    const classList = classId ? await subjectsForClass(classId, academicYear) : null
    const inClass = classList?.map((s) => s.id) ?? null

    const subjects = await db.subject.findMany({
      where: { academicYear, ...(inClass ? { id: { in: inClass } } : {}) },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      include: {
        _count: {
          select: { objectives: { where: { ...(classId ? { classId } : {}), ...tpInPeriod(academicYear, school?.semester ?? '1') } }, gradeRecords: true, subjectGrades: true },
        },
      },
    })
    // ?classId= → pakai urutan mapel milik rombel tersebut
    if (inClass) subjects.sort((a, b) => inClass.indexOf(a.id) - inClass.indexOf(b.id))
    const numbers = classList ? new Map(classList.map((s) => [s.id, s.no])) : numberItems(subjects)
    return ok(
      subjects.map((s) => ({
        no: numbers.get(s.id),
        id: s.id,
        name: s.name,
        category: s.category,
        academicYear: s.academicYear,
        order: s.order,
        levels: parseLevels(s.levels),
        tpCount: s._count.objectives,
        gradeCount: s._count.gradeRecords,
        sgCount: s._count.subjectGrades,
      }))
    )
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/subjects — { name, category?, number?, year? } → tambah mapel (default TA berjalan) */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const name = asString(b.name)
    if (!name) return bad('Nama mata pelajaran wajib diisi')
    if (name.length > 80) return bad('Nama mata pelajaran terlalu panjang (maks. 80 karakter)')

    const school = await db.school.findUnique({ where: { id: 'school' }, select: { academicYear: true } })
    const academicYear =
      typeof b.year === 'string' && /^\d{4}\/\d{4}$/.test(b.year) ? b.year : school?.academicYear ?? '2025/2026'

    const classId = asInt(b.classId)
    if (classId) {
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
      if (!(await db.classroom.findUnique({ where: { id: classId } }))) return bad('Kelas tidak ditemukan', 404)
    }

    const category = b.category === 'mulok' ? 'mulok' : 'wajib'
    const number = !classId ? asInt(b.number) : null
    if (number !== null && (number < 1 || number > 999)) return bad('Nomor urut harus 1–999')

    const dup = await db.subject.findUnique({ where: { name_academicYear: { name, academicYear } } })
    if (dup) {
      const already = classId && (await subjectsForClass(classId, academicYear)).some((s) => s.id === dup.id)
      if (!classId && dup.levels === '') {
        // pernah dikeluarkan dari template / dibuat guru → masukkan ke template
        await db.subject.update({ where: { id: dup.id }, data: { levels: null, category } })
        if (number) await setSchoolNumber(academicYear, dup.id, number, true)
        return ok(dup, 201)
      }
      if (!classId || already) return bad(`Mata pelajaran "${name}" sudah ada`, 409)
      await setClassSubject(classId, dup.id, true) // pakai mapel yang ada untuk kelas ini
      return ok(dup, 201)
    }

    const last = await db.subject.findFirst({
      where: { academicYear },
      orderBy: { order: 'desc' },
      select: { order: true },
    })
    // dibuat dari sebuah kelas → hanya untuk kelas itu; dari Buku Induk → default semua tingkat
    const subject = await db.subject.create({
      data: { name, academicYear, category, order: Math.max(0, last?.order ?? 0) + 1, levels: classId ? '' : null },
    })
    if (classId) await setClassSubject(classId, subject.id, true)
    if (number) await setSchoolNumber(academicYear, subject.id, number, true)
    return ok(subject, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
