import { createHash } from 'crypto'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, requireAdminUser, requireUser, parseAllowedClasses } from '@/lib/api-helpers'

/** Daftar kunci modul yang sah (untuk hak akses akun) */
const MODULE_KEYS = new Set([
  'dashboard', 'students', 'attendance', 'grades', 'report-cards', 'teachers',
  'finance', 'savings', 'library', 'inventory', 'letters', 'ppdb', 'announcements', 'settings',
])
const ROLES = new Set(['admin', 'operator', 'guru', 'kepsek'])

function parseAllowedModules(v: unknown): string | null | undefined {
  if (v === undefined) return undefined
  if (v === null) return null
  if (!Array.isArray(v)) return undefined
  const keys = v.filter((k): k is string => typeof k === 'string' && MODULE_KEYS.has(k))
  return JSON.stringify([...new Set(keys)])
}

/** `null` (semua kelas) | array id kelas → JSON string; tidak valid → undefined */
function parseAllowedClassesInput(v: unknown): string | null | undefined {
  if (v === undefined) return undefined
  if (v === null) return null
  if (!Array.isArray(v)) return undefined
  const ids = v.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0)
  return JSON.stringify([...new Set(ids)])
}

function sha256(v: string): string {
  return createHash('sha256').update(v).digest('hex')
}

function publicUser(u: { id: string; email: string; name: string; role: string; jabatan: string | null; phone: string | null; allowedModules: string | null; allowedClasses: string | null; createdAt: Date }) {
  let allowed: string[] | null = null
  try {
    allowed = u.allowedModules ? (JSON.parse(u.allowedModules) as string[]) : null
  } catch {
    allowed = null
  }
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    jabatan: u.jabatan,
    phone: u.phone,
    allowedModules: allowed,
    allowedClasses: parseAllowedClasses(u.allowedClasses),
    createdAt: u.createdAt,
  }
}

type Ctx = { params: Promise<{ id: string }> }

/**
 * PATCH /api/users/[id] — perbarui akun.
 * Admin/operator: boleh mengubah akun apa pun (peran, password, hak akses).
 * User biasa: hanya boleh mengubah data dirinya (nama, jabatan, telepon, password).
 */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const requester = await requireUser(req)
    if (!requester) return bad('Sesi tidak valid — masuk kembali', 403)

    const { id } = await params
    const target = await db.user.findUnique({ where: { id } })
    if (!target) return bad('Akun tidak ditemukan', 404)

    const isAdmin = requester.role === 'admin' || requester.role === 'operator'
    const isSelf = id === requester.id
    if (!isAdmin && !isSelf) return bad('Hanya operator/admin sekolah yang boleh mengubah akun lain', 403)

    const b = await req.json()

    // user biasa hanya boleh menyentuh field pribadi ini
    const allowedFields: Record<string, unknown> = {}
    const wantsSensitive =
      b.role !== undefined || b.allowedModules !== undefined || b.allowedClasses !== undefined ||
      (b.email !== undefined && !isAdmin)
    if (!isAdmin && wantsSensitive) {
      return bad('Hanya operator/admin sekolah yang boleh mengubah peran/hak akses', 403)
    }

    const name = asString(b.name)
    if (name) allowedFields.name = name

    if (b.role !== undefined) {
      const role = asString(b.role)
      if (!role || !ROLES.has(role)) return bad('Peran tidak valid (admin, operator, guru, atau kepsek)')
      if (isSelf && role !== requester.role) {
        return bad('Peran akun Anda sendiri tidak dapat diubah')
      }
      allowedFields.role = role
    }

    if (b.jabatan !== undefined) allowedFields.jabatan = asString(b.jabatan) ?? null
    if (b.phone !== undefined) allowedFields.phone = asString(b.phone) ?? null

    if (typeof b.password === 'string' && b.password !== '') {
      if (b.password.length < 6) return bad('Password minimal 6 karakter')
      allowedFields.password = sha256(b.password)
    }

    if (b.allowedModules !== undefined) {
      const allowed = parseAllowedModules(b.allowedModules)
      if (allowed === undefined) return bad('Daftar modul tidak valid')
      // jangan sampai akun operator/admin mengunci dirinya dari Pengaturan
      if (isSelf && requester.role !== 'guru' && requester.role !== 'kepsek' && allowed !== null && !JSON.parse(allowed).includes('settings')) {
        return bad('Akun Anda sendiri tetap memerlukan akses modul Pengaturan')
      }
      allowedFields.allowedModules = allowed
    }

    // kelas yang diampu (berlaku untuk role guru)
    if (b.allowedClasses !== undefined) {
      const allowedClasses = parseAllowedClassesInput(b.allowedClasses)
      if (allowedClasses === undefined) return bad('Daftar kelas tidak valid')
      allowedFields.allowedClasses = allowedClasses
    }

    if (!Object.keys(allowedFields).length) return bad('Tidak ada perubahan untuk disimpan')

    const user = await db.user.update({ where: { id }, data: allowedFields })
    return ok(publicUser(user))
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * DELETE /api/users/[id] — hapus akun (tidak boleh menghapus akun sendiri).
 */
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const admin = await requireAdminUser(req)
    if (!admin) return bad('Hanya operator/admin sekolah yang boleh menghapus akun', 403)

    const { id } = await params
    if (id === admin.id) return bad('Akun yang sedang masuk tidak dapat dihapus')

    const target = await db.user.findUnique({ where: { id } })
    if (!target) return bad('Akun tidak ditemukan', 404)

    await db.user.delete({ where: { id } })
    return ok({ deleted: true, name: target.name })
  } catch (e) {
    return handleDbError(e)
  }
}
