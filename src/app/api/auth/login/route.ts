import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { bad, handleDbError, parseAllowedClasses } from '@/lib/api-helpers'
import { hashPassword, verifyPassword, needsRehash } from '@/lib/password'
import { createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/session'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!email || !password) return bad('Email dan password wajib diisi')

    const user = await db.user.findUnique({ where: { email } })
    if (!user || !verifyPassword(password, user.password)) {
      return bad('Email atau password salah', 401)
    }

    // tingkatkan hash lama (SHA-256) ke scrypt secara otomatis
    if (needsRehash(user.password)) {
      await db.user.update({ where: { id: user.id }, data: { password: hashPassword(password) } })
    }

    const res = NextResponse.json({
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
    res.cookies.set(SESSION_COOKIE, await createSessionToken(user.id), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    })
    return res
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
