import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { subjectsForClass } from '@/lib/class-subjects'
import { DEFAULT_WEIGHTS, finalGrade, semesterRange, tpAverage, type RaporWeights } from '@/lib/grade-math'
import { tpInPeriod, tpPeriod } from '@/lib/tp-period'

export interface ArchiveRow {
  studentId: number
  nis: string
  name: string
  tp: (number | null)[]
  sts: number | null
  sas: number | null
  rata: number | null
  final: number | null
}

/**
 * Tutup semester: salin daftar nilai ke Arsip Buku Daftar Nilai, lalu kirim nilai
 * rapor (nilai akhir) dan rekap kehadiran ke Buku Induk. Tidak ada data yang
 * dihapus, dan aman dijalankan ulang (ditimpa dengan hasil terbaru).
 */
export async function closeSemester(academicYear: string, semester: string) {
  const range = semesterRange(academicYear, semester)
  const [rooms, cfg] = await Promise.all([
    db.classroom.findMany({ include: { students: { where: { status: 'Aktif' }, orderBy: { name: 'asc' } } } }),
    db.raporConfig.findUnique({ where: { id: 'rapor' } }),
  ])
  const weights: RaporWeights = {
    lm: cfg?.lmWeight ?? DEFAULT_WEIGHTS.lm,
    asts: cfg?.astsWeight ?? DEFAULT_WEIGHTS.asts,
    asas: cfg?.asasWeight ?? DEFAULT_WEIGHTS.asas,
  }

  const ops: Prisma.PrismaPromise<unknown>[] = []
  let sheets = 0
  let grades = 0

  for (const room of rooms) {
    const ids = room.students.map((s) => s.id)
    if (!ids.length) continue
    const [subjects, tps, subjectGrades, attendance] = await Promise.all([
      subjectsForClass(room.id, academicYear),
      db.learningObjective.findMany({
        where: { classId: room.id, subject: { academicYear }, ...tpInPeriod(academicYear, semester) },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        include: { scores: { where: { studentId: { in: ids } } } },
      }),
      db.subjectGrade.findMany({ where: { studentId: { in: ids }, academicYear, semester } }),
      db.attendance.findMany({ where: { studentId: { in: ids }, date: { gte: range.from, lte: range.to } } }),
    ])

    for (const [order, subject] of subjects.entries()) {
      const own = tps.filter((t) => t.subjectId === subject.id)
      const scores = own.map((t) => new Map(t.scores.map((s) => [s.studentId, s.value])))
      const rows: ArchiveRow[] = room.students.map((s) => {
        const sg = subjectGrades.find((g) => g.studentId === s.id && g.subjectId === subject.id)
        const tp = scores.map((m) => m.get(s.id) ?? null)
        const sts = sg?.sts ?? null
        const sas = sg?.sas ?? null
        return {
          studentId: s.id, nis: s.nis, name: s.name, tp, sts, sas,
          rata: tpAverage(tp),
          final: finalGrade({ tpValues: tp, sts, sas }, weights),
        }
      })
      // mapel tanpa satu pun nilai tidak diarsipkan (dan tidak menimpa arsip lama)
      if (!rows.some((r) => r.final !== null)) continue
      const data = {
        className: room.name,
        classLevel: room.level,
        order,
        tps: JSON.stringify(own.map((t) => t.title)),
        rows: JSON.stringify(rows),
      }
      const key = { academicYear, semester, classId: room.id, subjectName: subject.name }
      ops.push(
        db.arsipNilai.upsert({
          where: { academicYear_semester_classId_subjectName: key },
          update: data,
          create: { ...key, ...data },
        })
      )
      sheets++

      for (const r of rows) {
        if (r.final === null) continue
        const record = {
          studentId: r.studentId,
          subjectId: subject.id,
          classLevel: room.level,
          semester: Number(semester),
          academicYear,
        }
        ops.push(
          db.gradeRecord.upsert({
            where: { studentId_subjectId_classLevel_semester_academicYear: record },
            update: { score: r.final },
            create: { ...record, score: r.final },
          })
        )
        grades++
      }
    }

    for (const studentId of ids) {
      const own = attendance.filter((a) => a.studentId === studentId)
      if (!own.length) continue // jangan timpa rekap yang diisi manual / import
      const data = {
        sick: own.filter((a) => a.status === 'sakit').length,
        permit: own.filter((a) => a.status === 'izin').length,
        absent: own.filter((a) => a.status === 'alpha').length,
      }
      const key = { studentId, classLevel: room.level, semester: Number(semester), academicYear }
      ops.push(
        db.semesterAttendance.upsert({
          where: { studentId_classLevel_semester_academicYear: key },
          update: data,
          create: { ...key, ...data },
        })
      )
    }
  }

  // tandai TP lama sebagai milik semester ini agar tidak terbawa ke semester baru
  ops.push(
    db.learningObjective.updateMany({
      where: { period: null, subject: { academicYear } },
      data: { period: tpPeriod(academicYear, semester) },
    })
  )

  for (let i = 0; i < ops.length; i += 100) await db.$transaction(ops.slice(i, i + 100))
  return { sheets, grades }
}
