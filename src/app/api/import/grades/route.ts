import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import {
  cellStr,
  parseAcademicYear,
  parseClassLevel,
  parseCountCell,
  parseScoreCell,
} from '@/lib/import-normalize'
import { findStudentsByName, nextTempNis, resolveClassroom } from '@/lib/import-students'

/**
 * POST /api/import/grades — import nilai Buku Induk (diparse dari Excel di klien).
 * Body: { rows: [{ nis, name, classLevel, semester, academicYear,
 *                   scores: Record<string, unknown>, sick, permit, absent }] }
 *
 * Aturan:
 * - Siswa dicocokkan lewat NIS (atau nama bila NIS kosong).
 * - Siswa yang belum ada dibuat otomatis bila nama terisi.
 * - Catatan nilai cocok berdasarkan kombinasi siswa + kelas + semester + tahun pelajaran.
 * - Sel kosong TIDAK menghapus nilai lama.
 * - Nilai harus angka 0–100; selain itu baris ditolak dengan alasan per sel.
 * - Mapel yang belum ada pada TA tersebut dibuat otomatis (mapel khusus diperbolehkan).
 */

interface RowResult {
  row: number
  nis: string
  status: 'ok' | 'error'
  message: string
  saved?: number
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const rows: unknown[] = Array.isArray(b?.rows) ? b.rows : null
    if (!rows) return bad('Data baris tidak valid')
    if (rows.length > 2000) return bad('Maksimal 2.000 baris per import')

    const school = await db.school.findUnique({ where: { id: 'school' }, select: { academicYear: true } })
    const currentYear = school?.academicYear ?? '2025/2026'

    // cache mapel per TA
    const subjectCache = new Map<string, Map<string, { id: number; name: string }>>()
    async function subjectsFor(year: string) {
      if (!subjectCache.has(year)) {
        const list = await db.subject.findMany({ where: { academicYear: year } })
        subjectCache.set(year, new Map(list.map((s) => [s.name.toLowerCase(), s])))
      }
      return subjectCache.get(year)!
    }

    const results: RowResult[] = []
    let totalScores = 0
    let totalAttendance = 0

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] as Record<string, unknown>
      const rowNo = i + 1
      let nis = cellStr(raw.nis)
      const name = cellStr(raw.name)

      if (!nis && !name) {
        results.push({ row: rowNo, nis: '-', status: 'error', message: 'NIS dan nama kosong — baris dilewati' })
        continue
      }

      try {
        const problems: string[] = []

        let student = nis ? await db.student.findUnique({ where: { nis } }) : null
        if (!nis) {
          const matches = await findStudentsByName(name)
          if (matches.length > 1) {
            results.push({ row: rowNo, nis: '-', status: 'error', message: `Ada ${matches.length} siswa bernama ${name} — isi NIS` })
            continue
          }
          student = matches[0] ?? null
          if (student) nis = student.nis
        }
        if (!student && !name) {
          results.push({ row: rowNo, nis, status: 'error', message: `NIS ${nis} tidak ditemukan di data siswa` })
          continue
        }

        const classLevel = parseClassLevel(raw.classLevel)
        if (!classLevel) problems.push(`Kelas "${cellStr(raw.classLevel)}" tidak valid (isi 1–6)`)

        const semRaw = cellStr(raw.semester)
        const semester = Number(semRaw)
        if (!semRaw) problems.push('Semester wajib diisi (1 atau 2)')
        else if (!Number.isInteger(semester) || semester < 1 || semester > 2) {
          problems.push(`Semester "${semRaw}" tidak valid (isi 1 atau 2)`)
        }

        const academicYear = parseAcademicYear(raw.academicYear, currentYear)
        if (cellStr(raw.academicYear) && !academicYear) {
          problems.push(`Tahun pelajaran "${cellStr(raw.academicYear)}" tidak valid (contoh: 2024/2025)`)
        }

        // --- nilai per mapel ---
        const scoresInput = (raw.scores ?? {}) as Record<string, unknown>
        const validScores: { subjectKey: string; value: number }[] = []
        for (const [subjectName, cellValue] of Object.entries(scoresInput)) {
          const parsed = parseScoreCell(cellValue)
          if (parsed === undefined) {
            problems.push(`${subjectName}: nilai "${cellStr(cellValue)}" bukan angka 0–100`)
          } else if (parsed !== null) {
            validScores.push({ subjectKey: subjectName, value: parsed })
          }
        }
        if (!validScores.length && !cellStr(raw.sick) && !cellStr(raw.permit) && !cellStr(raw.absent)) {
          results.push({
            row: rowNo,
            nis,
            status: 'error',
            message: 'Tidak ada nilai yang terisi pada baris ini',
          })
          continue
        }

        // --- kehadiran ---
        const sick = parseCountCell(raw.sick)
        const permit = parseCountCell(raw.permit)
        const absent = parseCountCell(raw.absent)
        if (sick === undefined) problems.push(`Sakit "${cellStr(raw.sick)}" bukan angka bulat ≥ 0`)
        if (permit === undefined) problems.push(`Izin "${cellStr(raw.permit)}" bukan angka bulat ≥ 0`)
        if (absent === undefined) problems.push(`Tanpa keterangan "${cellStr(raw.absent)}" bukan angka bulat ≥ 0`)

        if (problems.length || !classLevel || !semester || !academicYear) {
          results.push({ row: rowNo, nis, status: 'error', message: problems.join('; ') || 'Data baris tidak lengkap' })
          continue
        }

        // --- siswa belum ada → buat otomatis (setelah baris lolos validasi) ---
        const isNewStudent = !student
        if (!student) {
          if (!nis) nis = await nextTempNis()
          // kelas pada file bisa kelas lampau; rombel aktif hanya diisi untuk TA berjalan
          const room = academicYear === currentYear ? await resolveClassroom(classLevel) : null
          student = await db.student.create({ data: { nis, name, gender: '', classId: room?.id ?? null } })
        }

        // --- simpan nilai ---
        const subjectMap = await subjectsFor(academicYear)
        let saved = 0
        for (const { subjectKey, value } of validScores) {
          // buat mapel khusus bila belum ada pada TA tersebut
          let subject = subjectMap.get(subjectKey.toLowerCase())
          if (!subject) {
            const last = await db.subject.findFirst({
              where: { academicYear },
              orderBy: { order: 'desc' },
              select: { order: true },
            })
            subject = await db.subject.create({
              data: { name: subjectKey, levels: '', academicYear, order: (last?.order ?? -1) + 1 },
            })
            subjectMap.set(subjectKey.toLowerCase(), subject)
          }
          await db.gradeRecord.upsert({
            where: {
              studentId_subjectId_classLevel_semester_academicYear: {
                studentId: student.id,
                subjectId: subject.id,
                classLevel,
                semester,
                academicYear,
              },
            },
            update: { score: value },
            create: {
              studentId: student.id,
              subjectId: subject.id,
              classLevel,
              semester,
              academicYear,
              score: value,
            },
          })
          saved++
        }
        totalScores += saved

        // --- simpan kehadiran (bila ada) ---
        if (sick !== null || permit !== null || absent !== null) {
          const current = await db.semesterAttendance.findUnique({
            where: {
              studentId_classLevel_semester_academicYear: {
                studentId: student.id,
                classLevel,
                semester,
                academicYear,
              },
            },
          })
          await db.semesterAttendance.upsert({
            where: {
              studentId_classLevel_semester_academicYear: {
                studentId: student.id,
                classLevel,
                semester,
                academicYear,
              },
            },
            update: {
              sick: sick ?? current?.sick ?? 0,
              permit: permit ?? current?.permit ?? 0,
              absent: absent ?? current?.absent ?? 0,
            },
            create: {
              studentId: student.id,
              classLevel,
              semester,
              academicYear,
              sick: sick ?? 0,
              permit: permit ?? 0,
              absent: absent ?? 0,
            },
          })
          totalAttendance++
        }

        const attNote =
          sick !== null || permit !== null || absent !== null ? ' + kehadiran' : ''
        results.push({
          row: rowNo,
          nis,
          status: 'ok',
          saved,
          message: `${isNewStudent ? 'Siswa baru ' : ''}${student.name}: ${saved} nilai${attNote} tersimpan (kelas ${classLevel} smt ${semester} TA ${academicYear})`,
        })
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Kesalahan tidak diketahui'
        results.push({ row: rowNo, nis, status: 'error', message: msg })
      }
    }

    return ok({
      results,
      total: rows.length,
      successRows: results.filter((r) => r.status === 'ok').length,
      failed: results.filter((r) => r.status === 'error').length,
      scoresSaved: totalScores,
      attendanceSaved: totalAttendance,
    })
  } catch (e) {
    return handleDbError(e)
  }
}
