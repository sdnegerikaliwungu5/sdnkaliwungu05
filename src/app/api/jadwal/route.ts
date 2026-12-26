import { db } from '@/lib/db'
import { ok, bad, asString, handleDbError } from '@/lib/api-helpers'
import { parseLevels, subjectsForClass } from '@/lib/class-subjects'
import { configSchema, defaultConfig, docSchema, type Config, type Doc } from '@/lib/jadwal/model'
import { canSchedule } from './access'

const docId = (year: string, semester: string) => `v2:${year}:${semester}`

function parse<T>(raw: string | undefined, read: (v: unknown) => T | null): T | null {
  try {
    return raw ? read(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

/** JP dari modul jadwal lama, agar tidak perlu diketik ulang */
function legacyJp(raw: string | undefined, classes: { id: number; level: number }[], subjects: { id: number; name: string }[]) {
  const loads = parse(raw, (v) => (v as { data?: { loads?: { classId: number; subject: string; jp: number }[] } }).data?.loads ?? null)
  const jp: Config['jp'] = {}
  for (const load of loads ?? []) {
    const level = classes.find((c) => c.id === load.classId)?.level
    const subject = subjects.find((s) => s.name.trim().toLowerCase() === String(load.subject).trim().toLowerCase())
    if (level && subject && load.jp > 0 && load.jp <= 20) jp[`${subject.id}:${level}`] = Math.round(load.jp)
  }
  return jp
}

/** GET /api/jadwal — semua data penyusun jadwal untuk periode berjalan */
export async function GET(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad('Anda tidak punya akses ke jadwal', 403)
    const school = await db.school.findFirst()
    const year = school?.academicYear || '2025/2026'
    const semester = school?.semester || '1'
    const [rooms, teachers, allSubjects, rows] = await Promise.all([
      db.classroom.findMany({ orderBy: [{ level: 'asc' }, { name: 'asc' }] }),
      db.teacher.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      db.subject.findMany({ where: { academicYear: year }, orderBy: [{ order: 'asc' }, { id: 'asc' }] }),
      db.jadwal.findMany({ where: { academicYear: year }, orderBy: { updatedAt: 'desc' } }),
    ])
    const classSubjects = Object.fromEntries(
      await Promise.all(rooms.map(async (c) => [c.id, (await subjectsForClass(c.id, year)).map((s) => s.id)] as const))
    )
    const used = new Set(Object.values(classSubjects).flat())
    const subjects = allSubjects
      .filter((s) => used.has(s.id) || parseLevels(s.levels).length)
      .map((s) => ({ id: s.id, name: s.name, levels: parseLevels(s.levels) }))
    const classes = rooms.map((c) => ({ id: c.id, name: c.name, level: c.level, homeroomId: c.homeroomTeacherId }))

    const own = rows.find((r) => r.id === docId(year, semester))
    const doc = parse(own?.data, (v) => docSchema.safeParse(v).data ?? null)
    // semester baru: warisi pengaturan semester sebelumnya (atau JP dari modul lama)
    let config: Config | null = doc?.config ?? null
    if (!config) {
      const prev = rows.find((r) => r.id.startsWith('v2:'))
      config = parse(prev?.data, (v) => configSchema.safeParse((v as Doc).config).data ?? null)
    }
    if (!config) {
      const old = rows.find((r) => r.id === `draft:${year}:${semester}`) ?? rows.find((r) => r.id.startsWith('draft:'))
      config = { ...defaultConfig(), jp: legacyJp(old?.data, classes, subjects) }
    }
    return ok({
      year,
      semester,
      classes,
      teachers,
      subjects,
      classSubjects,
      config,
      placed: doc?.placed ?? [],
      sig: doc?.sig ?? '',
      rev: own?.rev ?? 0,
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/** PUT — simpan otomatis; rev mencegah menimpa perubahan dari perangkat lain */
export async function PUT(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad('Anda tidak punya akses ke jadwal', 403)
    const b = await req.json()
    const year = asString(b.year)
    const semester = asString(b.semester)
    const doc = docSchema.safeParse(b.doc)
    if (!year || !semester || !doc.success) return bad('Ada isian jadwal yang belum benar (cek angka JP, menit, atau jam).')
    const id = docId(year, semester)
    const rev = Number(b.rev) || 0
    const data = JSON.stringify(doc.data)
    const stale = 'Jadwal sudah diubah di perangkat lain. Muat ulang halaman.'
    if (rev === 0) {
      if (await db.jadwal.findUnique({ where: { id } })) return bad(stale, 409)
      await db.jadwal.create({ data: { id, academicYear: year, semester, name: '', data } })
    } else {
      const done = await db.jadwal.updateMany({ where: { id, rev }, data: { data, rev: rev + 1 } })
      if (!done.count) return bad(stale, 409)
    }
    return ok({ rev: rev + 1 })
  } catch (e) {
    return handleDbError(e)
  }
}
