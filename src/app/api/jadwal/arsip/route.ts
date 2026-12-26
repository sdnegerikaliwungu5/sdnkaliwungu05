import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import { archiveSchema } from '@/lib/jadwal/archive'
import { canSchedule } from '../access'

// disimpan di tabel Jadwal dengan id berawalan "arsip:"
const PREFIX = 'arsip:'
const DENIED = 'Anda tidak punya akses ke jadwal'

export async function GET(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const rows = await db.jadwal.findMany({ where: { id: { startsWith: PREFIX } }, orderBy: { updatedAt: 'desc' } })
    return ok(
      rows.flatMap((row) => {
        try {
          const archive = archiveSchema.safeParse(JSON.parse(row.data)).data
          return archive ? [{ id: row.id, savedAt: row.updatedAt, archive }] : []
        } catch {
          return []
        }
      })
    )
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST — simpan jadwal sekarang atau berkas arsip yang diimpor */
export async function POST(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const archive = archiveSchema.safeParse(await req.json().catch(() => null)).data
    if (!archive) return bad('Berkas bukan arsip jadwal yang sah')
    await db.jadwal.create({
      data: {
        id: PREFIX + crypto.randomUUID(),
        academicYear: archive.year,
        semester: archive.semester,
        name: archive.name,
        data: JSON.stringify(archive),
      },
    })
    return ok({ success: true }, 201)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function DELETE(req: Request) {
  try {
    if (!(await canSchedule(req))) return bad(DENIED, 403)
    const id = new URL(req.url).searchParams.get('id') ?? ''
    if (!id.startsWith(PREFIX)) return bad('Arsip tidak ditemukan', 404)
    await db.jadwal.deleteMany({ where: { id } })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
