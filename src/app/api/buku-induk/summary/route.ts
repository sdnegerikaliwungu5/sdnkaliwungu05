import { parseLevels } from '@/lib/class-subjects'
import { numberItems } from '@/lib/subject-order'
import { db } from '@/lib/db'
import { ok, handleDbError } from '@/lib/api-helpers'

/**
 * GET /api/buku-induk/summary — ringkasan Buku Induk dari data nyata:
 * total aktif, L/P aktif, per kelas, lulusan tahun sebelumnya, total lulus,
 * tahun pelajaran berjalan, daftar mapel TA berjalan.
 */
export async function GET() {
  try {
    const school = await db.school.findUnique({ where: { id: 'school' } })
    const academicYear = school?.academicYear ?? '2025/2026'
    const startYear = Number(academicYear.split('/')[0])
    const prevGradYear = startYear // lulusan TA sebelumnya lulus pada tahun awal TA berjalan

    const [totalAktif, aktifL, aktifP, lulusTahunLalu, totalLulus, totalMutasi, classes, subjects] =
      await Promise.all([
        db.student.count({ where: { status: 'Aktif' } }),
        db.student.count({ where: { status: 'Aktif', gender: 'L' } }),
        db.student.count({ where: { status: 'Aktif', gender: 'P' } }),
        db.student.count({ where: { status: 'Lulus', graduateYear: prevGradYear } }),
        db.student.count({ where: { status: 'Lulus' } }),
        db.student.count({ where: { status: { in: ['Mutasi', 'Pindah', 'Keluar'] } } }),
        db.classroom.findMany({
          orderBy: [{ level: 'asc' }, { name: 'asc' }],
          include: {
            homeroomTeacher: { select: { name: true } },
            _count: { select: { students: { where: { status: 'Aktif' } } } },
          },
        }),
        db.subject.findMany({
          where: { academicYear },
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
          include: { _count: { select: { objectives: true, gradeRecords: true } } },
        }),
      ])

    const template = subjects.filter((s) => s.levels !== '')
    const numbers = numberItems(template)

    return ok({
      academicYear,
      semester: school?.semester ?? '1',
      totalAktif,
      aktifL,
      aktifP,
      lulusTahunLalu: { year: prevGradYear, count: lulusTahunLalu },
      totalLulus,
      totalMutasi,
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        level: c.level,
        homeroomTeacher: c.homeroomTeacher?.name ?? null,
        studentCount: c._count.students,
      })),
      subjects: template.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        order: numbers.get(s.id)!,
        levels: parseLevels(s.levels),
        tpCount: s._count.objectives,
        gradeCount: s._count.gradeRecords,
      })),
    })
  } catch (e) {
    return handleDbError(e)
  }
}
