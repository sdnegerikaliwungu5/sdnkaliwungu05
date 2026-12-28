import type { TpScore, SubjectGrade, Attendance, RaporNote, ClassProgress } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import {
  DEFAULT_WEIGHTS,
  DEFAULT_PREDICATES,
  type RaporWeights,
  type PredicateThresholds,
  type RaporPeriod,
  buildUraian,
  finalGrade,
  semesterRange,
} from '@/lib/grade-math'
import { subjectsForClass } from '@/lib/class-subjects'
import { tpInPeriod } from '@/lib/tp-period'
import { ekskulFor, kokurikulerFor } from '@/lib/rapor-ekstra-server'

/**
 * GET /api/report-cards?classId=N&semester=1&year=2025/2026&period=tengah|akhir
 * → data rapor per siswa untuk dicetak (tengah / akhir semester):
 * - nilai per mapel: LM (rata-rata semua TP), ASTS, ASAS, nilai akhir tertimbang,
 * - uraian ketercapaian tujuan pembelajaran (dibangun dari judul + nilai TP
 *   sesuai rentang predikat yang diatur),
 * - kehadiran terfilter rentang tanggal semester,
 * - catatan wali kelas & keputusan naik kelas / lulus (semester 2).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const classId = asInt(url.searchParams.get('classId'))
    const semester = url.searchParams.get('semester') ?? '1'
    const academicYear = url.searchParams.get('year') ?? '2025/2026'
    const periodParam = url.searchParams.get('period')
    const period: RaporPeriod = periodParam === 'tengah' ? 'tengah' : 'akhir'

    if (!classId) return bad('classId wajib diisi')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)

    const classroom = await db.classroom.findUnique({
      where: { id: classId },
      include: { homeroomTeacher: { select: { name: true, nip: true } } },
    })
    if (!classroom) return bad('Kelas tidak ditemukan', 404)

    // siswa diambil dulu — id-nya dipakai sebagai filter query lain
    const students = await db.student.findMany({
      where: { classId, status: 'Aktif' },
      orderBy: { name: 'asc' },
      select: { id: true, nis: true, nisn: true, name: true, gender: true, birthPlace: true, birthDate: true },
    })
    const ids = students.map((s) => s.id)
    const attRange = semesterRange(academicYear, semester)

    const [subjects, tps, tpScores, subjectGrades, attendance, school, raporConfig, notes, progress] =
      await Promise.all([
        subjectsForClass(classId, academicYear),
        db.learningObjective.findMany({
          where: { classId, subject: { academicYear }, ...tpInPeriod(academicYear, semester) },
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
          select: { id: true, subjectId: true, title: true },
        }),
        ids.length
          ? db.tpScore.findMany({
              where: { studentId: { in: ids } },
              select: { studentId: true, tpId: true, value: true },
            })
          : Promise.resolve([] as Pick<TpScore, 'studentId' | 'tpId' | 'value'>[]),
        ids.length
          ? db.subjectGrade.findMany({ where: { studentId: { in: ids }, semester, academicYear } })
          : Promise.resolve([] as SubjectGrade[]),
        ids.length
          ? db.attendance.findMany({
              where: { studentId: { in: ids }, date: { gte: attRange.from, lte: attRange.to } },
              select: { studentId: true, status: true },
            })
          : Promise.resolve([] as Pick<Attendance, 'studentId' | 'status'>[]),
        db.school.findUnique({ where: { id: 'school' } }),
        db.raporConfig.findUnique({ where: { id: 'rapor' } }),
        ids.length
          ? db.raporNote.findMany({ where: { studentId: { in: ids }, semester, academicYear } })
          : Promise.resolve([] as RaporNote[]),
        ids.length
          ? db.classProgress.findMany({ where: { studentId: { in: ids }, classLevel: classroom.level } })
          : Promise.resolve([] as ClassProgress[]),
      ])

    const weights: RaporWeights = {
      lm: raporConfig?.lmWeight ?? DEFAULT_WEIGHTS.lm,
      asts: raporConfig?.astsWeight ?? DEFAULT_WEIGHTS.asts,
      asas: raporConfig?.asasWeight ?? DEFAULT_WEIGHTS.asas,
    }
    // rentang predikat capaian (mempengaruhi deskripsi uraian tiap TP)
    const predicates: PredicateThresholds = {
      sangatBaik: raporConfig?.predSangatBaik ?? DEFAULT_PREDICATES.sangatBaik,
      baik: raporConfig?.predBaik ?? DEFAULT_PREDICATES.baik,
      cukup: raporConfig?.predCukup ?? DEFAULT_PREDICATES.cukup,
    }

    // indeks pencarian cepat
    const scoreMap = new Map(tpScores.map((s) => [`${s.studentId}:${s.tpId}`, s.value]))
    const tpBySubject = new Map<number, { id: number; title: string }[]>()
    for (const t of tps) {
      if (!tpBySubject.has(t.subjectId)) tpBySubject.set(t.subjectId, [])
      tpBySubject.get(t.subjectId)!.push({ id: t.id, title: t.title })
    }
    const sgMap = new Map(subjectGrades.map((g) => [`${g.studentId}:${g.subjectId}`, g]))
    const noteMap = new Map(notes.map((n) => [n.studentId, n]))
    const progressMap = new Map(
      progress
        .filter((p) => !p.academicYear || p.academicYear === academicYear)
        .map((p) => [p.studentId, p])
    )

    const attByStudent = new Map<number, { sakit: number; izin: number; alpha: number }>()
    for (const a of attendance) {
      const cur = attByStudent.get(a.studentId) ?? { sakit: 0, izin: 0, alpha: 0 }
      if (a.status === 'sakit') cur.sakit++
      else if (a.status === 'izin') cur.izin++
      else if (a.status === 'alpha') cur.alpha++
      attByStudent.set(a.studentId, cur)
    }

    const period2 = { academicYear, semester }
    const [kokurikuler, ekskul] = await Promise.all([
      kokurikulerFor(classId, period2, students),
      ekskulFor(period2, ids),
    ])

    return ok({
      raporDate: raporConfig?.raporDate ?? null,
      kegiatan: kokurikuler.kegiatan,
      school,
      classroom: {
        name: classroom.name,
        level: classroom.level,
        homeroomTeacher: classroom.homeroomTeacher?.name ?? '-',
        homeroomNip: classroom.homeroomTeacher?.nip || null,
      },
      semester,
      academicYear,
      period,
      weights,
      predicates,
      students: students.map((s) => {
        const subjectRows = subjects.map((sub) => {
          const tpList = (tpBySubject.get(sub.id) ?? []).map((t) => ({
            title: t.title,
            score: scoreMap.get(`${s.id}:${t.id}`) ?? null,
          }))
          const tpValues = tpList.map((t) => t.score)
          const filledTp = tpValues.filter((v): v is number => v !== null)
          const sg = sgMap.get(`${s.id}:${sub.id}`)
          return {
            subject: sub.name,
            category: sub.category,
            tpCount: tpValues.length,
            tpFilled: filledTp.length,
            rataTp: filledTp.length
              ? Math.round((filledTp.reduce((a, b) => a + b, 0) / filledTp.length) * 10) / 10
              : null,
            sts: sg?.sts ?? null,
            sas: sg?.sas ?? null,
            final: finalGrade(
              { tpValues, sts: sg?.sts ?? null, sas: sg?.sas ?? null },
              weights,
              period
            ),
            uraian: buildUraian(s.name, tpList, predicates),
          }
        })
        const finals = subjectRows.map((x) => x.final).filter((v): v is number => v !== null)
        const prog = progressMap.get(s.id)
        return {
          ...s,
          subjects: subjectRows,
          average: finals.length ? Math.round(finals.reduce((a, b) => a + b, 0) / finals.length) : null,
          attendance: attByStudent.get(s.id) ?? { sakit: 0, izin: 0, alpha: 0 },
          waliNote: noteMap.get(s.id)?.waliNote ?? '',
          parentNote: noteMap.get(s.id)?.parentNote ?? '',
          kokurikuler: kokurikuler.perStudent.get(s.id)?.deskripsi ?? '',
          capaian: kokurikuler.perStudent.get(s.id)?.capaian ?? {},
          ekskul: ekskul.perStudent.get(s.id) ?? [],
          decision: prog
            ? { result: prog.result, decisionDate: prog.decisionDate ?? '' }
            : { result: null, decisionDate: '' },
        }
      }),
    })
  } catch (e) {
    return handleDbError(e)
  }
}
