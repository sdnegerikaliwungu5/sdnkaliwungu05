import { createHash } from 'crypto'
import { db } from '@/lib/db'
import { ok, bad, handleDbError, parseAllowedClasses } from '@/lib/api-helpers'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!email || !password) return bad('Email dan password wajib diisi')

    const user = await db.user.findUnique({ where: { email } })
    const hash = createHash('sha256').update(password).digest('hex')
    if (!user || user.password !== hash) {
      return bad('Email atau password salah', 401)
    }

    return ok({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        jabatan: user.jabatan,
        phone: user.phone,
        allowedModules: user.allowedModules ? safeParseModules(user.allowedModules) : null,
        allowedClasses: user.allowedClasses === null ? null : parseAllowedClasses(user.allowedClasses),
      },
    })
  } catch (e) {
    return handleDbError(e)
  }
}

/** parse JSON array modul dengan aman; hasil tidak valid → null (semua akses) */
function safeParseModules(raw: string): string[] | null {
  try {
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null
  } catch {
    return null
  }
}
