import { db } from '@/lib/db'
import { parseContacts } from '@/lib/school-profile'
import { ok, bad, handleDbError, asString, asPhotoUrl, requireUser } from '@/lib/api-helpers'

/** School profile + academic config (singleton) */

export async function GET() {
  try {
    const school = await db.school.findUnique({ where: { id: 'school' } })
    return ok(school)
  } catch (e) {
    return handleDbError(e)
  }
}

export async function PATCH(req: Request) {
  try {
    // Guru tidak boleh mengubah data sekolah (keamanan data)
    const user = await requireUser(req)
    if (user?.role === 'guru') {
      return bad('Akses ditolak. Guru tidak dapat mengubah pengaturan sekolah.', 403)
    }

    const b = await req.json()
    const data: Record<string, unknown> = {}
    for (const k of ['name', 'npsn', 'address', 'district', 'city', 'province', 'phone', 'email', 'principal', 'principalNip', 'academicYear', 'semester', 'ppdbAnnounce', 'kopLine1', 'kopLine2', 'kopLine3', 'kopAddress', 'kopContact'] as const) {
      if (typeof b[k] === 'string') data[k] = b[k].trim()
    }
    if (typeof b.ppdbOpen === 'boolean') data.ppdbOpen = b.ppdbOpen

    // logo kop surat: data URL | '' (kembali ke default Lahseko)
    if (b.kopLogo !== undefined) {
      const logo = asPhotoUrl(b.kopLogo)
      if (logo === undefined && b.kopLogo !== null && b.kopLogo !== '') {
        return bad('Format logo tidak valid (gunakan JPG/PNG, maks. ±500KB)')
      }
      data.kopLogo = logo ?? null
    }

    if (typeof b.ppdbYear === 'string') {
      const m = b.ppdbYear.trim().match(/^(\d{4})\/(\d{4})$/)
      if (b.ppdbYear.trim() && (!m || Number(m[2]) !== Number(m[1]) + 1)) {
        return bad('Tahun ajaran PPDB tidak valid (cth. 2027/2028)')
      }
      data.ppdbYear = b.ppdbYear.trim() || null
    }

    if (typeof b.description === 'string') data.description = b.description.trim().slice(0, 500) || null
    for (const k of ['vision', 'mission'] as const) {
      if (typeof b[k] === 'string') data[k] = b[k].trim().slice(0, 2000) || null
    }
    if (Array.isArray(b.contacts)) {
      const contacts = parseContacts(b.contacts)
      data.contacts = contacts.length ? JSON.stringify(contacts) : null
    }

    if (data.name === '') return bad('Nama sekolah wajib diisi')

    const school = await db.school.update({ where: { id: 'school' }, data })
    return ok(school)
  } catch (e) {
    return handleDbError(e)
  }
}
