import { PrismaClient } from '@prisma/client'
import { createClient } from '@libsql/client'
import { PrismaLibSQL } from '@prisma/adapter-libsql'

/**
 * Koneksi database Lahseko.
 * - Lokal (default): SQLite file `db/lahseko.db` via DATABASE_URL file:…
 * - Vercel/Turso    : DATABASE_URL libsql://… + DATABASE_AUTH_TOKEN —
 *   memakai driver adapter @prisma/adapter-libsql agar SQLite tetap
 *   bisa dipakai di serverless (data persisten di Turso).
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL ?? 'file:./db/lahseko.db'
  const isLibsql = url.startsWith('libsql://') || url.startsWith('https://') || url.startsWith('http://')

  if (isLibsql) {
    const client = createClient({
      url,
      authToken: process.env.DATABASE_AUTH_TOKEN ?? undefined,
    })
    const adapter = new PrismaLibSQL(client)
    return new PrismaClient({ adapter })
  }

  return new PrismaClient()
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
