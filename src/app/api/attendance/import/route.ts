import { db } from '@/lib/db'
import { ok, bad, handleDbError, studentAccessError, asInt } from '@/lib/api-helpers'
import { cellStr, normalizeAttendanceStatus } from '@/lib/import-normalize'

/**
 * POST /api/attendance/import — import daftar hadir (sudah diparse dari Excel di klien).
 * Body: { classId?, records: [{ nis?, name?, date: 'YYYY-MM-DD', status }], holidays?: [{date, name}] }
 * classId = kelas yang tertulis di file; pencocokan nama didahulukan di kelas itu.
 *
 * Aturan:
 * - Siswa dicocokkan lewat NIS bila ada; jika kosong/tidak ketemu, dicocokkan lewat
 *   nama (tidak peka huruf besar/kecil — format file guru memakai huruf kapital).
 * - Status menerima kode H/S/I/A atau kata lengkap (hadir/sakit/izin/alpha).
 * - holidays (opsional): hari libur terdeteksi dari file — di-upsert ke pengaturan libur.
 * - Baris tidak valid dilaporkan; sisanya tetap disimpan.
 */

interface ImportError {
  nis: string
  date: string
  message: string
}

/** Validasi tanggal kalender sungguhan (bukan sekadar pola digit) */
function isValidCalendarDate(iso: string): boolean {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12) return false
  const last = new Date(y, mo, 0).getDate()
  return d >= 1 && d <= last
}

type Status = 'hadir' | 'sakit' | 'izin' | 'alpha'

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const rawRecords: unknown[] = Array.isArray(b?.records) ? b.records : null
    if (!rawRecords) return bad('Data records tidak valid')
    if (rawRecords.length > 5000) return bad('Maksimal 5.000 sel absensi per import')

    /* ---- kumpulkan pasangan valid ---- */
    type Clean = { nis: string; name: string; date: string; status: Status }
    const clean: Clean[] = []
    const errors: ImportError[] = []

    for (let i = 0; i < rawRecords.length; i++) {
      const r = rawRecords[i] as Record<string, unknown>
      const nis = cellStr(r.nis)
      const name = cellStr(r.name)
      const date = cellStr(r.date)
      const status = normalizeAttendanceStatus(r.status)
      if (!nis && !name) {
        errors.push({ nis: '-', date, message: `Baris ${i + 1}: NIS & nama siswa kosong` })
        continue
      }
      if (!isValidCalendarDate(date)) {
        errors.push({ nis: nis || name, date, message: `Tanggal "${date}" bukan tanggal kalender yang valid` })
        continue
      }
      if (!status) {
        errors.push({ nis: nis || name, date, message: `Status "${cellStr(r.status)}" tidak dikenali (H/S/I/A)` })
        continue
      }
      clean.push({ nis, name, date, status })
    }

    /* ---- hari libur terdeteksi dari file → upsert ke pengaturan ---- */
    let savedHolidays = 0
    if (Array.isArray(b?.holidays) && b.holidays.length) {
      const validHolidays = (b.holidays as { date?: unknown; name?: unknown }[])
        .map((h) => ({ date: cellStr(h.date), name: cellStr(h.name)?.slice(0, 120) ?? '' }))
        .filter((h) => isValidCalendarDate(h.date) && h.name)
      for (const h of validHolidays) {
        await db.holiday.upsert({
          where: { date: h.date },
          update: { name: h.name },
          create: { date: h.date, name: h.name },
        })
        savedHolidays++
      }
    }

    /* ---- cocokkan NIS / nama → siswa (ambang seluruh sekolah, case-insensitive) ---- */
    const classId = asInt(b?.classId)
    const students = await db.student.findMany({ select: { id: true, nis: true, name: true, classId: true } })
    // siswa kelas pada file didahulukan bila ada nama yang sama
    students.sort((x, y) => Number(y.classId === classId) - Number(x.classId === classId))
    const idByNis = new Map<string, number>()
    const idByName = new Map<string, number>()
    for (const s of students) {
      if (!idByNis.has(s.nis)) idByNis.set(s.nis, s.id)
      const key = s.name.trim().toLowerCase()
      if (!idByName.has(key)) idByName.set(key, s.id)
    }

    type Op = ReturnType<typeof db.attendance.upsert>
    const ops: Op[] = []
    const matchedIds = new Set<number>()
    let skipped = 0
    const seen = new Set<string>()
    for (const c of clean) {
      let studentId: number | undefined
      if (c.nis) studentId = idByNis.get(c.nis)
      if (!studentId && c.name) studentId = idByName.get(c.name.trim().toLowerCase())
      if (!studentId) {
        errors.push({
          nis: c.nis || c.name,
          date: c.date,
          message: c.nis
            ? `NIS ${c.nis} tidak ditemukan di Buku Induk${c.name ? ` (nama "${c.name}" juga tidak cocok)` : ''}`
            : `Nama "${c.name}" tidak ditemukan di Buku Induk`,
        })
        skipped++
        continue
      }
      matchedIds.add(studentId)
      seen.add(`${studentId}|${c.date}`)
      ops.push(
        db.attendance.upsert({
          where: { studentId_date: { studentId, date: c.date } },
          update: { status: c.status },
          create: { studentId, date: c.date, status: c.status },
        })
      )
    }

    /* guru hanya dapat mengimpor absensi siswa di kelas yang diampu */
    const sErr = await studentAccessError(req, [...matchedIds])
    if (sErr) return bad(sErr, 403)

    /* simpan bertahap agar tidak melebihi batas variabel SQLite */
    const CHUNK = 400
    let saved = 0
    for (let i = 0; i < ops.length; i += CHUNK) {
      const chunk = ops.slice(i, i + CHUNK)
      await db.$transaction(chunk)
      saved += chunk.length
    }

    return ok({
      saved,
      skipped,
      savedHolidays,
      errors,
      total: rawRecords.length,
    })
  } catch (e) {
    return handleDbError(e)
  }
}
