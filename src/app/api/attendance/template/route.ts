import { db } from '@/lib/db'
import { bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import { getAttendanceConfig, monthDayInfos } from '@/lib/attendance-days'
import { buildTemplateWorkbook, workbookToBuffer } from '@/lib/attendance-excel'

export const dynamic = 'force-dynamic'

/**
 * GET /api/attendance/template?month=YYYY-MM&classId=N
 * → file .xlsx template daftar hadir (kolom libur merah + keterangan hari libur).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const month = url.searchParams.get('month')?.trim() ?? ''
    const classId = asInt(url.searchParams.get('classId'))

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return bad('Parameter month harus format YYYY-MM')
    if (!classId) return bad('Pilih kelas terlebih dahulu')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)

    const [cfg, school, classroom, students] = await Promise.all([
      getAttendanceConfig(),
      db.school.findUnique({ where: { id: 'school' } }),
      db.classroom.findUnique({
        where: { id: classId },
        include: { homeroomTeacher: true },
      }),
      db.student.findMany({
        where: { status: 'Aktif', classId },
        orderBy: { name: 'asc' },
        select: { name: true, gender: true },
      }),
    ])

    if (!students.length) return bad('Belum ada siswa di kelas ini — tambahkan siswa lewat Buku Induk dulu')

    const dayInfos = monthDayInfos(month, cfg)
    const wb = buildTemplateWorkbook({
      month,
      dayInfos,
      students: students.map((s) => ({ name: s.name, gender: s.gender, cells: new Map() })),
      school: {
        name: school?.kopLine3 || school?.name || 'SEKOLAH DASAR',
        academicYear: school?.academicYear ?? '2025/2026',
        principal: school?.principal ?? null,
      },
      homeroom: classroom?.homeroomTeacher
        ? { name: classroom.homeroomTeacher.name, nip: classroom.homeroomTeacher.nip }
        : null,
      className: classroom?.name ?? '-',
    })

    const buf = await workbookToBuffer(wb)
    const filename = `Template_Daftar_Hadir_Kelas_${classroom?.name ?? classId}_${month}.xlsx`

    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    return handleDbError(e)
  }
}
