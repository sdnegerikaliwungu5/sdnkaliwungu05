import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, asPhotoUrl, asIjazahScores, parseClassProgressInput, requireUser, allowedClassIdsForUser } from '@/lib/api-helpers'
import { compareNis, normalizeStatus } from '@/lib/import-normalize'

/** Alias status lama → Mutasi */
const MUTASI_ALIASES = ['Mutasi', 'Pindah', 'Keluar']

/** GET /api/students?q=&classId=&status=&year=&sort=&page=&perPage= | all=1 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const classId = asInt(url.searchParams.get('classId'))
    const status = url.searchParams.get('status')?.trim() ?? ''
    const year = asInt(url.searchParams.get('year'))
    const sort = url.searchParams.get('sort') ?? ''
    const all = url.searchParams.get('all') === '1'
    const page = Math.max(1, asInt(url.searchParams.get('page')) ?? 1)
    const perPage = Math.min(100, Math.max(1, asInt(url.searchParams.get('perPage')) ?? 12))

    const where: Record<string, unknown> = {}

    /* guru dengan pembatasan kelas hanya melihat siswa di kelas yang diampu */
    const user = await requireUser(req)
    const allowedClasses = allowedClassIdsForUser(user)
    if (allowedClasses !== null) {
      if (classId && !allowedClasses.includes(classId)) {
        return bad('Anda hanya dapat membuka kelas yang diampu oleh Anda', 403)
      }
      where.classId = classId && allowedClasses.includes(classId) ? classId : { in: allowedClasses }
    }

    if (q) {
      where.OR = [
        { name: { contains: q } },
        { nis: { contains: q } },
        { nisn: { contains: q } },
        { parentName: { contains: q } },
        { fatherName: { contains: q } },
        { motherName: { contains: q } },
      ]
    }
    if (classId && allowedClasses === null) where.classId = classId
    const normStatus = normalizeStatus(status)
    if (normStatus === 'Aktif' || normStatus === 'Lulus') where.status = normStatus
    else if (normStatus === 'Mutasi') where.status = { in: MUTASI_ALIASES }
    // filter tahun: lulus → tahun lulus, mutasi → tahun mutasi
    if (year && normStatus === 'Lulus') where.graduateYear = year
    if (year && normStatus === 'Mutasi') where.transferYear = year

    // ambil semua yang cocok lalu urutkan numerik di memori (NIS bisa beda panjang)
    const students = await db.student.findMany({
      where,
      include: { classroom: { select: { name: true, level: true } } },
      orderBy: [{ classId: 'asc' }, { name: 'asc' }],
    })

    let sorted = students
    switch (sort) {
      case 'nis-asc':
        sorted = [...students].sort((a, b) => compareNis(a.nis, b.nis) || a.name.localeCompare(b.name, 'id'))
        break
      case 'nis-desc':
        sorted = [...students].sort((a, b) => compareNis(b.nis, a.nis) || a.name.localeCompare(b.name, 'id'))
        break
      case 'name-asc':
        sorted = [...students].sort((a, b) => a.name.localeCompare(b.name, 'id'))
        break
      case 'name-desc':
        sorted = [...students].sort((a, b) => b.name.localeCompare(a.name, 'id'))
        break
      case 'class-asc':
        sorted = [...students].sort(
          (a, b) =>
            (a.classroom?.level ?? 99) - (b.classroom?.level ?? 99) ||
            (a.classroom?.name ?? '').localeCompare(b.classroom?.name ?? '') ||
            compareNis(a.nis, b.nis)
        )
        break
      default:
        // legacy: kelas lalu nama
        break
    }

    const total = sorted.length
    const data = all ? sorted : sorted.slice((page - 1) * perPage, page * perPage)

    // pas foto tidak dikirim pada daftar (hemat payload) — hanya lewat detail/export
    const rows = data.map(({ photo, ...rest }) => rest)

    return ok({
      data: rows,
      total,
      page: all ? 1 : page,
      perPage: all ? total : perPage,
      totalPages: all ? 1 : Math.max(1, Math.ceil(total / perPage)),
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/students — tambah siswa (field Buku Induk lengkap) */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const name = asString(b.name)
    const nis = asString(b.nis)
    const gender = asString(b.gender)
    if (!name || !nis || !gender) return bad('Nama, NIS, dan jenis kelamin wajib diisi')

    const dup = await db.student.findUnique({ where: { nis } })
    if (dup) return bad(`NIS ${nis} sudah terdaftar milik ${dup.name}`, 409)

    const status = b.status !== undefined ? normalizeStatus(b.status) : 'Aktif'
    if (b.status !== undefined && !status) return bad('Status tidak valid (pilih Aktif, Lulus, atau Mutasi)')

    /* guru hanya dapat menambah siswa ke kelas yang diampu */
    const newClassId = asInt(b.classId)
    if (newClassId) {
      const user = await requireUser(req)
      const allowed = allowedClassIdsForUser(user)
      if (allowed !== null && !allowed.includes(newClassId)) {
        return bad('Anda hanya dapat mengelola kelas yang diampu oleh Anda', 403)
      }
    }

    const student = await db.student.create({
      data: {
        name,
        nis,
        nisn: asString(b.nisn) ?? null,
        gender,
        classId: newClassId,
        birthPlace: asString(b.birthPlace) ?? null,
        birthDate: asString(b.birthDate) ?? null,
        address: asString(b.address) ?? null,
        fatherName: asString(b.fatherName) ?? null,
        motherName: asString(b.motherName) ?? null,
        guardianName: asString(b.guardianName) ?? null,
        parentName: asString(b.parentName) ?? null,
        parentPhone: asString(b.parentPhone) ?? null,
        status: status ?? 'Aktif',
        graduateYear: asInt(b.graduateYear),
        nextSchool: asString(b.nextSchool) ?? null,
        transferYear: asInt(b.transferYear),
        transferSchool: asString(b.transferSchool) ?? null,
        photo: asPhotoUrl(b.photo) ?? null,
        // Formulir Buku Induk A–D
        religion: asString(b.religion) ?? null,
        nationality: asString(b.nationality) ?? null,
        siblings: asInt(b.siblings),
        fatherEducation: asString(b.fatherEducation) ?? null,
        fatherAddress: asString(b.fatherAddress) ?? null,
        motherEducation: asString(b.motherEducation) ?? null,
        motherAddress: asString(b.motherAddress) ?? null,
        guardianRelation: asString(b.guardianRelation) ?? null,
        guardianEducation: asString(b.guardianEducation) ?? null,
        guardianJob: asString(b.guardianJob) ?? null,
        entryType: asString(b.entryType) ?? null,
        prevOrigin: asString(b.prevOrigin) ?? null,
        prevSchoolName: asString(b.prevSchoolName) ?? null,
        prevSchoolAddress: asString(b.prevSchoolAddress) ?? null,
        prevTransferSchool: asString(b.prevTransferSchool) ?? null,
        prevTransferClass: asInt(b.prevTransferClass),
        entryDate: asString(b.entryDate) ?? null,
        entryClass: asInt(b.entryClass),
        transferFromClass: asInt(b.transferFromClass),
        transferAcceptDate: asString(b.transferAcceptDate) ?? null,
        transferAcceptClass: asInt(b.transferAcceptClass),
        // Formulir Buku Induk E — nilai ijazah
        ijazahNumber: asString(b.ijazahNumber) ?? null,
        ijazahScores: asIjazahScores(b.ijazahScores) ?? null,
      },
      include: { classroom: { select: { name: true, level: true } } },
    })

    // Seksi E — kemajuan kelas (naik/tinggal/lulus per tingkat)
    const progress = parseClassProgressInput(b.classProgress)
    if (progress) {
      await db.$transaction(
        progress
          .filter((p) => p.result)
          .map((p) =>
            db.classProgress.upsert({
              where: { studentId_classLevel: { studentId: student.id, classLevel: p.classLevel } },
              update: { academicYear: p.academicYear, result: p.result, decisionDate: p.decisionDate },
              create: { studentId: student.id, ...p },
            })
          )
      )
    }

    return ok(student, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
