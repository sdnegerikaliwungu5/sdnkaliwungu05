import { db } from '@/lib/db'
import { ok, bad, notFound, asString, handleDbError, requireUser, requireAdminUser } from '@/lib/api-helpers'
import { canAccessModule } from '@/lib/modules'
import { subjectsForClass } from '@/lib/class-subjects'
import { parseDoc } from '@/lib/jadwal/schema'
import type { ScheduleDoc } from '@/lib/jadwal/types'

const draftId = (year: string, semester: string) => `draft:${year}:${semester}`

/** user dengan akses modul jadwal; mengubah jadwal hanya admin/operator */
async function open(req: Request) {
  const user = await requireUser(req)
  if (!user) return null
  let modules: string[] | null = null
  try {
    modules = user.allowedModules ? (JSON.parse(user.allowedModules) as string[]) : null
  } catch {
    modules = []
  }
  if (!canAccessModule(modules, 'schedule')) return null
  return { canEdit: !!(await requireAdminUser(req)) }
}

/** GET /api/jadwal?year&semester — draf + daftar versi; ?version=id — satu versi */
export async function GET(req: Request) {
  try {
    const access = await open(req)
    if (!access) return bad('Anda tidak punya akses ke jadwal', 403)
    const q = new URL(req.url).searchParams
    const version = q.get('version')
    if (version) {
      const row = await db.jadwal.findUnique({ where: { id: version } })
      return row ? ok({ name: row.name, doc: JSON.parse(row.data) as ScheduleDoc }) : notFound('Versi jadwal')
    }
    const school = await db.school.findFirst()
    const year = q.get('year') || school?.academicYear || ''
    const semester = q.get('semester') || school?.semester || ''
    const [classes, teachers, pupils, rows, periods] = await Promise.all([
      db.classroom.findMany({ orderBy: [{ level: 'asc' }, { name: 'asc' }] }),
      db.teacher.findMany({ orderBy: { name: 'asc' }, select: { id: true, nip: true, name: true } }),
      access.canEdit ? db.student.findMany({ where: { status: 'Aktif' }, select: { nis: true, classId: true } }) : [],
      db.jadwal.findMany({ where: { academicYear: year, semester }, orderBy: { updatedAt: 'desc' } }),
      db.jadwal.findMany({ distinct: ['academicYear', 'semester'], select: { academicYear: true, semester: true } }),
    ])
    const draft = rows.find((r) => r.id === draftId(year, semester))
    const subjects = access.canEdit
      ? await Promise.all(classes.map(async (c) => ({ classId: c.id, names: (await subjectsForClass(c.id, year)).map((s) => s.name) })))
      : []
    return ok({
      year,
      semester,
      canEdit: access.canEdit,
      classes: classes.map((c) => ({ id: c.id, name: c.name, level: c.level, homeroomId: c.homeroomTeacherId })),
      teachers,
      pupils,
      subjects,
      periods,
      draft: draft ? { doc: JSON.parse(draft.data) as ScheduleDoc, rev: draft.rev } : null,
      versions: rows.filter((r) => r.id !== draft?.id).map((r) => ({ id: r.id, name: r.name, updatedAt: r.updatedAt })),
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/** PUT — simpan draf; rev mencegah menimpa perubahan orang lain */
export async function PUT(req: Request) {
  try {
    const access = await open(req)
    if (!access?.canEdit) return bad('Hanya admin yang bisa mengubah jadwal', 403)
    const b = await req.json()
    const year = asString(b.year)
    const semester = asString(b.semester)
    const doc = parseDoc(b.doc)
    if (!year || !semester || !doc) return bad('Data jadwal tidak sah')
    const id = draftId(year, semester)
    const rev = Number(b.rev) || 0
    const data = JSON.stringify(doc)
    if (rev === 0) {
      if (await db.jadwal.findUnique({ where: { id } })) return bad('Jadwal sudah diubah di perangkat lain. Muat ulang halaman.', 409)
      await db.jadwal.create({ data: { id, academicYear: year, semester, name: '', data } })
    } else {
      const done = await db.jadwal.updateMany({ where: { id, rev }, data: { data, rev: rev + 1 } })
      if (!done.count) return bad('Jadwal sudah diubah di perangkat lain. Muat ulang halaman.', 409)
    }
    return ok({ rev: rev + 1 })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST — simpan sebagai versi bernama */
export async function POST(req: Request) {
  try {
    const access = await open(req)
    if (!access?.canEdit) return bad('Hanya admin yang bisa mengubah jadwal', 403)
    const b = await req.json()
    const year = asString(b.year)
    const semester = asString(b.semester)
    const name = asString(b.name)?.slice(0, 60)
    const doc = parseDoc(b.doc)
    if (!year || !semester || !doc) return bad('Data jadwal tidak sah')
    if (!name) return bad('Nama versi wajib diisi')
    const row = await db.jadwal.create({
      data: { id: crypto.randomUUID(), academicYear: year, semester, name, data: JSON.stringify(doc) },
    })
    return ok({ id: row.id }, 201)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(req: Request) {
  try {
    const access = await open(req)
    if (!access?.canEdit) return bad('Hanya admin yang bisa mengubah jadwal', 403)
    const id = new URL(req.url).searchParams.get('version') ?? ''
    if (id.startsWith('draft:')) return bad('Draf tidak bisa dihapus')
    await db.jadwal.deleteMany({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
