/** Sidik sandi (PBKDF2) untuk membuka kunci mode pengunjung saat tidak ada internet */
export interface Lock {
  salt: string
  hash: string
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 210_000 },
    key,
    256
  )
  return hex(new Uint8Array(bits))
}

export async function createLock(password: string): Promise<Lock> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
  return { salt, hash: await derive(password, salt) }
}

export const matchesLock = async (password: string, lock: Lock) => (await derive(password, lock.salt)) === lock.hash
