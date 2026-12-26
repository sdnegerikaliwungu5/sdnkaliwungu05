import { db } from '@/lib/db'
import { ok, bad, handleDbError, requireUser } from '@/lib/api-helpers'
import { parseClassOrder, stringifyClassOrder } from '@/lib/subject-order'
import { closeSemester } from '@/lib/semester-close'

export const maxDuration = 60

/** Siswa + kelas saat ini (ringkas untuk daftar konfirmasi). */
interface StuckStudent {
  id: number
  name: string
  className: string
  classLevel: number
}

/**
 * Analisis keputusan siswa aktif untuk lanjut ke tahun pelajaran berikutnya.
 * HANYA siswa dengan keputusan "naik" (kelas 1–5) dan "lulus" (kelas 6) yang
 * dipindahkan. Siswa "tinggal kelas" / "tidak lulus" TETAP di kelasnya —
 * daftar nilai Buku Induk mereka terpisah per tahun pengulangan.
 */
async function analyzeAdvance() {
  const school = await db.school.findUnique({ where: { id: 'school' } })
  const current = school?.academicYear ?? '2025/2026'
  const m = current.match(/^(\d{4})\/(\d{4})$/)
  if (!m) return { invalid: true as const, current }

  const aktif = await db.student.findMany({
    where: { status: 'Aktif' },
    include: { classroom: true, classProgress: true },
  })

  const naik: StuckStudent[] = []
  const lulus: StuckStudent[] = []
  const tinggal: StuckStudent[] = []
  const tidakLulus: StuckStudent[] = []
  const belum: StuckStudent[] = []
  let tanpaKelas = 0

  for (const s of aktif) {
    const cls = s.classroom
    const level = cls?.level
    if (!level) {
      tanpaKelas++
      continue
    }
    const info = { id: s.id, name: s.name, className: cls.name, classLevel: level }
    // keputusan tingkat kelas saat ini (bari tahun ini / tanpa tahun)
    const decision = s.classProgress.find(
      (p) => p.classLevel === level && (!p.academicYear || p.academicYear === current)
    )
    if (level >= 6) {
      if (decision?.result === 'lulus') lulus.push(info)
      else if (decision?.result === 'tidak-lulus') tidakLulus.push(info)
      else belum.push(info)
    } else {
      if (decision?.result === 'naik') naik.push(info)
      else if (decision?.result === 'tinggal') tinggal.push(info)
      else belum.push(info)
    }
  }

  return {
    invalid: false as const,
    current,
    next: `${Number(m[1]) + 1}/${Number(m[2]) + 1}`,
    graduateYear: Number(m[2]),
    semester: school?.semester ?? '1',
    naik,
    lulus,
    tinggal,
    tidakLulus,
    belum,
    tanpaKelas,
  }
}

/**
 * GET /api/buku-induk/advance-year — PRATINJAU tanpa mengubah apa pun:
 * siswa mana yang akan naik / lulus, dan siapa yang tinggal kelas /
 * tidak lulus / belum ada keputusan (tidak dipindahkan).
 */
export async function GET() {
  try {
    const a = await analyzeAdvance()
    if (a.invalid) return bad('Format tahun pelajaran sekolah tidak valid')
    return ok(a)
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST /api/buku-induk/advance-year — lanjut ke semester / tahun berikutnya.
 * WAJIB body { confirm: true, semester, year } — semester & tahun harus sama
 * dengan yang berjalan, agar tombol tidak terjalankan dua kali.
 *
 * Kedua semester: daftar nilai diarsipkan, nilai rapor dikirim ke Buku Induk.
 * Semester 1: hanya pindah ke semester 2.
 *
 * Efek (setelah dikonfirmasi):
 * - Siswa aktif kelas 1–5 berkeputusan "naik" naik satu tingkat (dipetakan ke
 *   rombel tingkat berikutnya).
 * - Siswa aktif kelas 6 berkeputusan "lulus" → status Lulus (tahun lulus =
 *   tahun akhir TA yang ditinggalkan), kelas dikosongkan.
 * - Siswa "tinggal kelas" / "tidak lulus" / belum ada keputusan TIDAK
 *   dipindahkan — tetap di kelas yang sama (mengulang).
 * - Mata pelajaran TA berjalan disalin ke TA baru; tahun pelajaran sekolah
 *   bertambah satu tahun.
 */
export async function POST(req: Request) {
  try {
    // Guru tidak boleh menjalankan perpindahan tahun pelajaran (keamanan data)
    const user = await requireUser(req)
    if (user?.role === 'guru') {
      return bad('Akses ditolak. Guru tidak dapat menjalankan lanjut tahun ajaran.', 403)
    }

    const b = await req.json().catch(() => ({}))
    if (b?.confirm !== true) {
      return bad('Konfirmasi diperlukan. Tidak ada perubahan yang dilakukan.')
    }

    const preview = await analyzeAdvance()
    if (preview.invalid) return bad('Format tahun pelajaran sekolah tidak valid')
    const { current, next, graduateYear, semester } = preview
    if (b.semester !== semester || b.year !== current) {
      return bad('Semester / tahun pelajaran sudah berubah. Muat ulang halaman lalu periksa kembali.', 409)
    }
    if (next === current) return bad('Sudah berada di tahun pelajaran tersebut')

    const closed = await closeSemester(current, semester)
    if (semester !== '2') {
      await db.school.update({ where: { id: 'school' }, data: { semester: '2' } })
      return ok({ success: true, mode: 'semester' as const, ...closed, newYear: current })
    }

    const result = await db.$transaction(async (tx) => {
      const classrooms = await tx.classroom.findMany({ orderBy: [{ level: 'asc' }, { name: 'asc' }] })
      const byLevel = new Map<number, typeof classrooms>()
      for (const c of classrooms) {
        if (!byLevel.has(c.level)) byLevel.set(c.level, [])
        byLevel.get(c.level)!.push(c)
      }

      const aktif = await tx.student.findMany({
        where: { status: 'Aktif' },
        include: { classroom: true, classProgress: true },
      })

      let promoted = 0
      let graduated = 0
      let skipped = 0
      const tinggal: StuckStudent[] = []
      const tidakLulus: StuckStudent[] = []
      const belum: StuckStudent[] = []

      for (const s of aktif) {
        const cls = s.classroom
        const level = cls?.level
        if (!level) {
          skipped++ // aktif tanpa kelas — tidak dinaikkan
          continue
        }
        const info = { id: s.id, name: s.name, className: cls.name, classLevel: level }
        const decision = s.classProgress.find(
          (p) => p.classLevel === level && (!p.academicYear || p.academicYear === current)
        )

        if (level >= 6) {
          if (decision?.result === 'lulus') {
            await tx.student.update({
              where: { id: s.id },
              data: { status: 'Lulus', graduateYear, classId: null },
            })
            graduated++
          } else if (decision?.result === 'tidak-lulus') {
            tidakLulus.push(info) // mengulang kelas 6
          } else {
            belum.push(info)
          }
        } else {
          if (decision?.result === 'naik') {
            const targets = byLevel.get(level + 1) ?? []
            let target = targets.find((t) => t.name.slice(-1) === cls.name.slice(-1))
            if (!target && targets.length) target = targets[0]
            if (!target) {
              // rombel tingkat berikutnya belum ada → buat otomatis
              target = await tx.classroom.create({
                data: { name: String(level + 1), level: level + 1 },
              })
              byLevel.set(level + 1, [target])
            }
            await tx.student.update({ where: { id: s.id }, data: { classId: target.id } })
            promoted++
          } else if (decision?.result === 'tinggal') {
            tinggal.push(info) // mengulang kelas yang sama
          } else {
            belum.push(info)
          }
        }
      }

      // salin mapel ke TA baru (lewati yang sudah ada)
      const currentSubjects = await tx.subject.findMany({ where: { academicYear: current } })
      const existingNew = await tx.subject.findMany({
        where: { academicYear: next },
        select: { name: true },
      })
      const existingNames = new Set(existingNew.map((s) => s.name))
      let subjectsCopied = 0
      const newIds = new Map<number, number>()
      for (const s of currentSubjects) {
        if (existingNames.has(s.name)) continue
        const copy = await tx.subject.create({
          data: { name: s.name, category: s.category, academicYear: next, order: s.order, levels: s.levels },
        })
        const own = await tx.classSubject.findMany({ where: { subjectId: s.id } })
        for (const o of own) {
          await tx.classSubject.create({ data: { classId: o.classId, subjectId: copy.id, active: o.active } })
        }
        newIds.set(s.id, copy.id)
        subjectsCopied++
      }

      // urutan mapel per rombel ikut dipindahkan ke mapel TA baru
      for (const c of classrooms) {
        const own = parseClassOrder(c.subjectOrder)
        if (!own.size) continue
        await tx.classroom.update({
          where: { id: c.id },
          data: {
            subjectOrder: stringifyClassOrder(new Map([...own].map(([id, n]) => [newIds.get(id) ?? id, n]))),
          },
        })
      }

      // buku kunjungan perpustakaan tahun ini masuk arsip
      const { count: visitsArchived } = await tx.libraryVisit.updateMany({
        where: { archivedYear: null },
        data: { archivedYear: current },
      })

      await tx.school.update({
        where: { id: 'school' },
        data: { academicYear: next, semester: '1', visitsArchivedAt: new Date().toISOString() },
      })

      return {
        promoted,
        graduated,
        skipped,
        subjectsCopied,
        visitsArchived,
        previousYear: current,
        newYear: next,
        graduateYear,
        tinggal,
        tidakLulus,
        belum,
      }
    }, { maxWait: 10_000, timeout: 60_000 })

    return ok({ success: true, mode: 'tahun' as const, ...closed, ...result })
  } catch (e) {
    return handleDbError(e)
  }
}
