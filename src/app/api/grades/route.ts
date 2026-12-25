import type { Prisma, TpScore, SubjectGrade } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, asString, asFloatOrNull, classAccessError, studentAccessError } from '@/lib/api-helpers'
import { clampScore } from '@/lib/grade-math'
import { tpInPeriod } from '@/lib/tp-period'

/**
 * GET /api/grades?classId=N&subjectId=N&semester=1&year=2025/2026
 * → grid daftar nilai: siswa × TP (sumatif) + STS + SAS.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const classId = asInt(url.searchParams.get('classId'))
    const subjectId = asInt(url.searchParams.get('subjectId'))
    const semester = url.searchParams.get('semester') ?? '1'
    const academicYear = url.searchParams.get('year') ?? '2025/2026'

    if (!classId) return bad('classId wajib diisi')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)
    if (!subjectId) return bad('subjectId wajib diisi')

    const subject = await db.subject.findUnique({
      where: { id: subjectId },
      include: { objectives: { where: { classId, ...tpInPeriod(academicYear, semester) }, orderBy: [{ order: 'asc' }, { id: 'asc' }] } },
    })
    if (!subject) return bad('Mata pelajaran tidak ditemukan', 404)

    const students = await db.student.findMany({
      where: { classId, status: 'Aktif' },
      orderBy: { name: 'asc' },
      select: { id: true, nis: true, name: true },
    })
    const ids = students.map((s) => s.id)

    const [tpScores, subjectGrades] = await Promise.all([
      ids.length
        ? db.tpScore.findMany({
            where: { studentId: { in: ids }, tpId: { in: subject.objectives.map((t) => t.id) } },
          })
        : Promise.resolve([] as TpScore[]),
      ids.length
        ? db.subjectGrade.findMany({ where: { studentId: { in: ids }, subjectId, semester, academicYear } })
        : Promise.resolve([] as SubjectGrade[]),
    ])

    const scoreMap = new Map(tpScores.map((s) => [`${s.studentId}:${s.tpId}`, s.value]))
    const sgMap = new Map(subjectGrades.map((g) => [g.studentId, g]))

    return ok({
      subject: { id: subject.id, name: subject.name },
      semester,
      academicYear,
      tps: subject.objectives.map((t) => ({ id: t.id, title: t.title, order: t.order })),
      rows: students.map((s) => {
        const sg = sgMap.get(s.id)
        const tpMap: Record<string, number | null> = {}
        let recorded = sg?.sts != null || sg?.sas != null
        for (const t of subject.objectives) {
          const v = scoreMap.get(`${s.id}:${t.id}`) ?? null
          tpMap[String(t.id)] = v
          if (v !== null) recorded = true
        }
        return {
          studentId: s.id,
          nis: s.nis,
          name: s.name,
          tpScores: tpMap,
          sts: sg?.sts ?? null,
          sas: sg?.sas ?? null,
          recorded,
        }
      }),
    })
  } catch (e) {
    return handleDbError(e)
  }
}

interface SaveRecord {
  studentId: number
  tpScores?: Record<string, number | null>
  sts?: number | null
  sas?: number | null
}

/**
 * POST /api/grades — simpan massal
 * { subjectId, semester, academicYear, records: [{ studentId, tpScores?: {tpId: nilai|null}, sts?, sas? }] }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const subjectId = asInt(b.subjectId)
    const semester = asString(b.semester) ?? '1'
    const academicYear = asString(b.academicYear) ?? '2025/2026'
    const records: SaveRecord[] = Array.isArray(b.records) ? b.records : []

    if (!subjectId) return bad('Mata pelajaran wajib dipilih')
    if (!records.length) return bad('Tidak ada data nilai untuk disimpan')

    /* guru hanya dapat mengisi nilai siswa di kelas yang diampu */
    const sErr = await studentAccessError(req, records.map((r) => Number(r.studentId)))
    if (sErr) return bad(sErr, 403)

    const subject = await db.subject.findUnique({
      where: { id: subjectId },
      include: { objectives: true },
    })
    if (!subject) return bad('Mata pelajaran tidak ditemukan', 404)
    const tpClass = new Map(subject.objectives.map((t) => [t.id, t.classId]))

    const studentIds = records.map((r) => Number(r.studentId)).filter((n) => Number.isInteger(n) && n > 0)
    const students = studentIds.length
      ? await db.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, classId: true } })
      : []
    const studentClass = new Map(students.map((s) => [s.id, s.classId]))

    const ops: Prisma.PrismaPromise<unknown>[] = []
    let saved = 0

    for (const r of records) {
      const studentId = Number(r.studentId)
      if (!studentClass.has(studentId)) continue

      const hasSts = r.sts !== undefined
      const hasSas = r.sas !== undefined
      const tpEntries = Object.entries(r.tpScores ?? {}).filter(
        ([k]) => tpClass.has(Number(k)) && tpClass.get(Number(k)) === studentClass.get(studentId)
      )

      if (hasSts || hasSas) {
        const data: Record<string, number | null> = {}
        if (hasSts) data.sts = sanitize(r.sts)
        if (hasSas) data.sas = sanitize(r.sas)
        ops.push(
          db.subjectGrade.upsert({
            where: { studentId_subjectId_semester_academicYear: { studentId, subjectId, semester, academicYear } },
            update: data,
            create: { studentId, subjectId, semester, academicYear, ...data },
          })
        )
      }

      for (const [tpId, value] of tpEntries) {
        // nilai kosong hanya menghapus data yang sudah ada — tidak membuat baris baru
        if (value === null) {
          ops.push(
            db.tpScore.updateMany({ where: { studentId, tpId: Number(tpId) }, data: { value: null } })
          )
        } else {
          ops.push(
            db.tpScore.upsert({
              where: { studentId_tpId: { studentId, tpId: Number(tpId) } },
              update: { value: sanitize(value) },
              create: { studentId, tpId: Number(tpId), value: sanitize(value) },
            })
          )
        }
      }
      saved++
    }

    await db.$transaction(ops)
    return ok({ success: true, saved })
  } catch (e) {
    return handleDbError(e)
  }
}

/** nilai → number 0–100 | null (kosong) */
function sanitize(v: unknown): number | null {
  const n = asFloatOrNull(v)
  return n === null ? null : clampScore(n)
}
