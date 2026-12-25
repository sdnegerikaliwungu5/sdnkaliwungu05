import type { TpScore, SubjectGrade } from '@prisma/client'
import { db } from '@/lib/db'
import { bad, handleDbError, asInt, classAccessError } from '@/lib/api-helpers'
import { finalGrade, DEFAULT_WEIGHTS, type RaporWeights } from '@/lib/grade-math'
import * as XLSX from 'xlsx'
import { tpInPeriod } from '@/lib/tp-period'

/**
 * GET /api/grades/export?classId=N&subjectId=N&semester=1&year=2025/2026
 * → unduh .xlsx daftar nilai (bernilai terakhir — sekaligus template import).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const classId = asInt(url.searchParams.get('classId'))
    const subjectId = asInt(url.searchParams.get('subjectId'))
    const semester = url.searchParams.get('semester') ?? '1'
    const academicYear = url.searchParams.get('year') ?? '2025/2026'

    if (!classId) return bad('classId wajib diisi')
    if (!subjectId) return bad('subjectId wajib diisi')

    const err = await classAccessError(req, classId)
    if (err) return bad(err, 403)

    const [classroom, subject] = await Promise.all([
      db.classroom.findUnique({ where: { id: classId } }),
      db.subject.findUnique({
        where: { id: subjectId },
        include: { objectives: { where: { classId, ...tpInPeriod(academicYear, semester) }, orderBy: [{ order: 'asc' }, { id: 'asc' }] } },
      }),
    ])
    if (!classroom) return bad('Kelas tidak ditemukan', 404)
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
    const cfg = await db.raporConfig.findUnique({ where: { id: 'rapor' } })
    const weights: RaporWeights = {
      lm: cfg?.lmWeight ?? DEFAULT_WEIGHTS.lm,
      asts: cfg?.astsWeight ?? DEFAULT_WEIGHTS.asts,
      asas: cfg?.asasWeight ?? DEFAULT_WEIGHTS.asas,
    }

    /* ---- sheet "Nilai" — header: NIS, Nama, TP n, ASTS, ASAS, Nilai Akhir ---- */
    const header = ['NIS', 'Nama Siswa']
    const tpLabels = subject.objectives.map((t, i) => `TP ${i + 1}`)
    header.push(...tpLabels, 'ASTS', 'ASAS', 'Nilai Akhir')

    const rows: (string | number | null)[][] = students.map((s) => {
      const sg = sgMap.get(s.id)
      const tpVals = subject.objectives.map((t) => scoreMap.get(`${s.id}:${t.id}`) ?? null)
      const fin = finalGrade({ tpValues: tpVals, sts: sg?.sts ?? null, sas: sg?.sas ?? null }, weights)
      return [s.nis, s.name, ...tpVals, sg?.sts ?? null, sg?.sas ?? null, fin]
    })

    const ws = XLSX.utils.aoa_to_sheet([header, ...rows])
    // lebar kolom nyaman dibaca
    ws['!cols'] = [
      { wch: 12 },
      { wch: 26 },
      ...tpLabels.map(() => ({ wch: 10 })),
      { wch: 9 },
      { wch: 9 },
      { wch: 12 },
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Nilai')

    /* ---- sheet "TP" — daftar tujuan pembelajaran (dokumentasi kolom) ---- */
    const tpSheet = XLSX.utils.aoa_to_sheet([
      ['Kolom', 'Deskripsi TP'],
      ...subject.objectives.map((t, i) => [`TP ${i + 1}`, t.title]),
    ])
    tpSheet['!cols'] = [{ wch: 10 }, { wch: 80 }]
    XLSX.utils.book_append_sheet(wb, tpSheet, 'Daftar TP')

    /* ---- sheet "Petunjuk" ---- */
    const guide = XLSX.utils.aoa_to_sheet([
      ['Petunjuk import nilai'],
      [''],
      ['1. File ini adalah template sekaligus data nilai terakhir.'],
      ['2. Ubah / isi nilai pada sheet "Nilai" (kolom TP n, ASTS, ASAS).'],
      ['3. Kolom NIS dan Nama Siswa jangan diubah — dipakai untuk mencocokkan siswa.'],
      ['4. Kolom "Nilai Akhir" dihitung otomatis — nilai yang diubah akan diabaikan.'],
      ['5. Kosongkan sel bila ingin menghapus nilai (menjadi belum dinilai).'],
      ['6. Simpan file, lalu unggah lewat tombol "Import" di modul Nilai Lahseko.'],
      [''],
      [`Kelas: ${classroom.name}`, `Mapel: ${subject.name}`],
      [`Semester: ${semester}`, `TA: ${academicYear}`],
      [`Bobot (LM/ASTS/ASAS): ${weights.lm}/${weights.asts}/${weights.asas}`],
    ])
    guide['!cols'] = [{ wch: 90 }]
    XLSX.utils.book_append_sheet(wb, guide, 'Petunjuk')

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer

    const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    const filename = `nilai-${slug(subject.name)}-kelas-${slug(classroom.name)}-smt-${semester}.xlsx`

    return new Response(new Uint8Array(buf), {
      status: 200,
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
