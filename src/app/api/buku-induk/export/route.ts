import { db } from '@/lib/db'
import { ok, handleDbError, asInt } from '@/lib/api-helpers'
import { normalizeStatus, compareNis } from '@/lib/import-normalize'

/**
 * GET /api/buku-induk/export?status=&classId=&year= — data lengkap untuk
 * export Buku Induk Lengkap (PDF & Excel rekap): siswa terfilter (NIS naik)
 * + riwayat akademik + kehadiran + daftar mapel per tahun pelajaran.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const status = url.searchParams.get('status')?.trim() ?? ''
    const classId = asInt(url.searchParams.get('classId'))
    const year = asInt(url.searchParams.get('year'))

    const where: Record<string, unknown> = {}
    const normStatus = normalizeStatus(status)
    if (normStatus === 'Aktif' || normStatus === 'Lulus') where.status = normStatus
    else if (normStatus === 'Mutasi') where.status = { in: ['Mutasi', 'Pindah', 'Keluar'] }
    if (classId && normStatus === 'Aktif') where.classId = classId
    if (year && normStatus === 'Lulus') where.graduateYear = year
    if (year && normStatus === 'Mutasi') where.transferYear = year

    const [school, students, subjects] = await Promise.all([
      db.school.findUnique({ where: { id: 'school' } }),
      db.student.findMany({
        where,
        include: {
          classroom: { select: { name: true, level: true } },
          gradeRecords: { include: { subject: { select: { name: true, order: true } } } },
          semAttendance: true,
          classProgress: { orderBy: { classLevel: 'asc' } },
        },
      }),
      db.subject.findMany({ orderBy: [{ academicYear: 'asc' }, { order: 'asc' }, { id: 'asc' }] }),
    ])

    // urutkan NIS terkecil → terbesar secara numerik
    const sorted = [...students].sort((a, b) => compareNis(a.nis, b.nis) || a.name.localeCompare(b.name, 'id'))

    const subjectsByYear: Record<string, { id: number; name: string; order: number }[]> = {}
    for (const s of subjects) {
      if (!subjectsByYear[s.academicYear]) subjectsByYear[s.academicYear] = []
      subjectsByYear[s.academicYear].push({ id: s.id, name: s.name, order: s.order })
    }

    const data = sorted.map((s) => ({
      id: s.id,
      nis: s.nis,
      nisn: s.nisn,
      name: s.name,
      gender: s.gender,
      className: s.classroom?.name ?? null,
      classLevel: s.classroom?.level ?? null,
      birthPlace: s.birthPlace,
      birthDate: s.birthDate,
      address: s.address,
      fatherName: s.fatherName,
      motherName: s.motherName,
      guardianName: s.guardianName,
      parentPhone: s.parentPhone,
      status: s.status,
      graduateYear: s.graduateYear,
      nextSchool: s.nextSchool,
      transferYear: s.transferYear,
      transferSchool: s.transferSchool,
      photo: s.photo,
      // Formulir Buku Induk A–D
      religion: s.religion,
      nationality: s.nationality,
      siblings: s.siblings,
      fatherEducation: s.fatherEducation,
      fatherAddress: s.fatherAddress,
      motherEducation: s.motherEducation,
      motherAddress: s.motherAddress,
      guardianRelation: s.guardianRelation,
      guardianEducation: s.guardianEducation,
      guardianJob: s.guardianJob,
      entryType: s.entryType,
      prevOrigin: s.prevOrigin,
      prevSchoolName: s.prevSchoolName,
      prevSchoolAddress: s.prevSchoolAddress,
      prevTransferSchool: s.prevTransferSchool,
      prevTransferClass: s.prevTransferClass,
      entryDate: s.entryDate,
      entryClass: s.entryClass,
      transferFromClass: s.transferFromClass,
      transferAcceptDate: s.transferAcceptDate,
      transferAcceptClass: s.transferAcceptClass,
      // Formulir Buku Induk E
      ijazahNumber: s.ijazahNumber,
      ijazahScores: s.ijazahScores,
      progress: s.classProgress.map((p) => ({
        classLevel: p.classLevel,
        academicYear: p.academicYear,
        result: p.result,
        decisionDate: p.decisionDate,
      })),
      history: s.gradeRecords.map((g) => ({
        classLevel: g.classLevel,
        semester: g.semester,
        academicYear: g.academicYear,
        subject: g.subject.name,
        score: g.score,
      })),
      attendance: s.semAttendance.map((a) => ({
        classLevel: a.classLevel,
        semester: a.semester,
        academicYear: a.academicYear,
        sick: a.sick,
        permit: a.permit,
        absent: a.absent,
      })),
    }))

    return ok({
      school: {
        name: school?.name ?? 'Sekolah',
        address: school?.address ?? '',
        city: school?.city ?? '',
        province: school?.province ?? '',
        npsn: school?.npsn ?? '',
        principal: school?.principal ?? '',
        academicYear: school?.academicYear ?? '',
        // kop surat resmi — dipakai kop PDF Buku Induk Lengkap (portrait)
        kopLine1: school?.kopLine1 ?? '',
        kopLine2: school?.kopLine2 ?? '',
        kopLine3: school?.kopLine3 ?? '',
        kopAddress: school?.kopAddress ?? '',
        kopContact: school?.kopContact ?? '',
        kopLogo: school?.kopLogo ?? '',
      },
      subjectsByYear,
      students: data,
      total: data.length,
    })
  } catch (e) {
    return handleDbError(e)
  }
}
