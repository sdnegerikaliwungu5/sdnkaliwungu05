import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session'

/** API yang boleh dibuka tanpa login (login/logout + data publik beranda). */
const PUBLIC_API = new Set([
  '/api/auth/login',
  '/api/auth/logout',
  '/api/public/summary',
  '/api/public/ppdb',
])

export async function proxy(req: NextRequest) {
  if (PUBLIC_API.has(req.nextUrl.pathname)) return NextResponse.next()

  let session: { uid: string } | null = null
  try {
    session = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)
  } catch {
    return NextResponse.json({ error: 'Server belum dikonfigurasi (SESSION_SECRET)' }, { status: 503 })
  }
  if (!session) {
    return NextResponse.json({ error: 'Sesi berakhir, silakan masuk kembali' }, { status: 401 })
  }

  // Abaikan x-user-id kiriman browser; pakai id dari sesi yang sudah terverifikasi.
  const headers = new Headers(req.headers)
  headers.set('x-user-id', session.uid)
  return NextResponse.next({ request: { headers } })
}

export const config = { matcher: ['/api/:path*'] }
