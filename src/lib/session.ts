/**
 * Sesi login bertanda tangan (HMAC-SHA256) — aman dipakai di middleware (Edge)
 * maupun route API (Node). Rahasia diambil dari env SESSION_SECRET.
 */
export const SESSION_COOKIE = 'lahseko_session'
export const SESSION_MAX_AGE = 60 * 60 * 12 // 12 jam

const enc = new TextEncoder()

function toB64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64Url(str: string): Uint8Array<ArrayBuffer> {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function getKey(): Promise<CryptoKey> {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 16) throw new Error('SESSION_SECRET belum diatur')
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

export async function createSessionToken(uid: string): Promise<string> {
  const payload = toB64Url(
    enc.encode(JSON.stringify({ uid, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE }))
  )
  const sig = await crypto.subtle.sign('HMAC', await getKey(), enc.encode(payload))
  return `${payload}.${toB64Url(new Uint8Array(sig))}`
}

/** Kembalikan { uid } bila token sah & belum kedaluwarsa, selain itu null. */
export async function verifySessionToken(token?: string | null): Promise<{ uid: string } | null> {
  if (!token) return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  try {
    const ok = await crypto.subtle.verify('HMAC', await getKey(), fromB64Url(sig), enc.encode(payload))
    if (!ok) return null
    const data = JSON.parse(new TextDecoder().decode(fromB64Url(payload))) as { uid?: string; exp?: number }
    if (!data.uid || typeof data.exp !== 'number' || data.exp < Math.floor(Date.now() / 1000)) return null
    return { uid: data.uid }
  } catch (e) {
    if (e instanceof Error && e.message.includes('SESSION_SECRET')) throw e
    return null
  }
}
