import { db } from '@/lib/db'
import { ok, bad, handleDbError, asInt, asDateOrNull, classAccessError, studentAccessError } from '@/lib/api-helpers'
import { getAttendanceConfig, computeDayInfo } from '@/lib/attendance-days'

/**
 * GET /api/attendance?date=YYYY-MM-DD&classId=N
 * → roster with current status; `filled` = sudah diabsen hari itu;
 *   `dayInfo` = status hari efektif (hari masuk & bukan libur).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const date = asDateOrNull(url.searchParams.get('date')) ?? new Date().toISOString().slice(0, 10)
    const classId = asInt(url.searchParams.get('classId'))

    if (classId) {
      const err = await classAccessError(req, classId)
      if (err) return bad(err, 403)
    }

    const cfg = await getAttendanceConfig()
    const dayInfo = computeDayInfo(date, cfg)

    const students = await db.student.findMany({
      where: { status: 'Aktif', ...(classId ? { classId } : {}) },
      orderBy: { name: 'asc' },
      select: { id: true, nis: true, name: true, gender: true },
    })
    const records = await db.attendance.findMany({ where: { date } })
    const map = new Map(records.map((r) => [r.studentId, r]))

    return ok({
      date,
      filled: records.length > 0,
      dayInfo: {
        effective: dayInfo.effective,
        dayName: dayInfo.dayName,
        holidayName: dayInfo.holidayName,
        reason: dayInfo.reason,
      },
      students: students.map((s) => ({
        ...s,
        status: map.get(s.id)?.status ?? 'hadir',
        recorded: map.has(s.id),
      })),
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST /api/attendance — bulk save (hanya pada hari efektif)
 * { date, records: [{ studentId, status }] }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const date = asDateOrNull(b.date)
    const records: { studentId: number; status: string }[] = Array.isArray(b.records) ? b.records : []

    if (!date) return bad('Tanggal tidak valid')
    if (!records.length) return bad('Tidak ada data absensi untuk disimpan')

    /* guru hanya dapat mengisi absensi siswa di kelas yang diampu */
    const sErr = await studentAccessError(
      req,
      records.map((r) => Number(r.studentId)).filter((n) => Number.isInteger(n) && n > 0)
    )
    if (sErr) return bad(sErr, 403)

    /* hari efektif: guru hanya menginput kehadiran pada hari masuk & bukan libur */
    const cfg = await getAttendanceConfig()
    const dayInfo = computeDayInfo(date, cfg)
    if (!dayInfo.effective) {
      return bad(`${date} bukan hari efektif — ${dayInfo.reason}. Ubah di tab Pengaturan Hari bila perlu.`, 422)
    }

    const valid = new Set(['hadir', 'sakit', 'izin', 'alpha'])
    const ops = records
      .filter((r) => valid.has(r.status))
      .map((r) => ({
        where: { studentId_date: { studentId: Number(r.studentId), date } },
        update: { status: r.status },
        create: { studentId: Number(r.studentId), date, status: r.status },
      }))

    await db.$transaction(ops.map((op) => db.attendance.upsert({ where: op.where, update: op.update, create: op.create })))
    return ok({ success: true, saved: ops.length, date })
  } catch (e) {
    return handleDbError(e)
  }
}
