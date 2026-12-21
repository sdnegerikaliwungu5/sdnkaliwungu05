import { createHash } from 'crypto'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, requireAdminUser, parseAllowedClasses } from '@/lib/api-helpers'

/** Daftar kunci modul yang sah (untuk hak akses akun) */
const MODULE_KEYS = new Set([
  'dashboard', 'students', 'attendance', 'grades', 'report-cards', 'teachers',
  'finance', 'savings', 'library', 'inventory', 'letters', 'ppdb', 'announcements', 'settings',
])
const ROLES = new Set(['admin', 'operator', 'guru', 'kepsek'])

/** `null` | array string → JSON string untuk disimpan; tidak valid → undefined */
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

/** Bentuk aman user untuk dikirim ke klien (tanpa password) */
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

/**
 * GET /api/users — daftar akun (hanya admin/operator).
 */
export async function GET(req: Request) {
  try {
    const admin = await requireAdminUser(req)
    if (!admin) return bad('Hanya operator/admin sekolah yang boleh mengelola akun', 403)

    const users = await db.user.findMany({ orderBy: { createdAt: 'asc' } })
    return ok({ data: users.map(publicUser), total: users.length })
  } catch (e) {
    return handleDbError(e)
  }
}

/**
 * POST /api/users — buat akun baru (guru dsb.) beserta hak akses modul & kelas.
 * { email, name, role, password, jabatan?, phone?, allowedModules?: string[] | null,
 *   allowedClasses?: number[] | null }  — allowedClasses berlaku untuk role guru.
 */
export async function POST(req: Request) {
  try {
    const admin = await requireAdminUser(req)
    if (!admin) return bad('Hanya operator/admin sekolah yang boleh membuat akun', 403)

    const b = await req.json()
    const email = asString(b.email)?.toLowerCase() ?? ''
    const name = asString(b.name)
    const role = asString(b.role) ?? 'guru'
    const password = typeof b.password === 'string' ? b.password : ''

    if (!name) return bad('Nama wajib diisi')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Format email tidak valid')
    if (!ROLES.has(role)) return bad('Peran tidak valid (admin, operator, guru, atau kepsek)')
    if (password.length < 6) return bad('Password minimal 6 karakter')

    const dup = await db.user.findUnique({ where: { email } })
    if (dup) return bad(`Email ${email} sudah dipakai akun ${dup.name}`, 409)

    const allowed = parseAllowedModules(b.allowedModules)
    if (allowed === undefined && b.allowedModules !== undefined) return bad('Daftar modul tidak valid')

    const allowedClasses = parseAllowedClassesInput(b.allowedClasses)
    if (allowedClasses === undefined && b.allowedClasses !== undefined) {
      return bad('Daftar kelas tidak valid')
    }

    const user = await db.user.create({
      data: {
        email,
        name,
        role,
        password: sha256(password),
        jabatan: asString(b.jabatan) ?? null,
        phone: asString(b.phone) ?? null,
        allowedModules: allowed ?? null,
        allowedClasses: allowedClasses ?? null,
      },
    })
    return ok(publicUser(user), 201)
  } catch (e) {
    return handleDbError(e)
  }
}
