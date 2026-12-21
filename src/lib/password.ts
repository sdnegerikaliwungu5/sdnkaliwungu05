import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'crypto'

/** Hash password baru (scrypt + salt acak). Format: scrypt$salt$hash */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${hash}`
}

/** Cek password; juga menerima hash lama (SHA-256) agar akun lama tetap bisa masuk. */
export function verifyPassword(password: string, stored: string): boolean {
  if (stored.startsWith('scrypt$')) {
    const [, salt, hash] = stored.split('$')
    if (!salt || !hash) return false
    const expected = Buffer.from(hash, 'hex')
    const actual = scryptSync(password, salt, 64)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }
  const legacy = Buffer.from(createHash('sha256').update(password).digest('hex'))
  const given = Buffer.from(stored)
  return legacy.length === given.length && timingSafeEqual(legacy, given)
}

/** true bila hash masih format lama dan perlu ditingkatkan saat login. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith('scrypt$')
}
