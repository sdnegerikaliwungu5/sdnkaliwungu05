import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

/** Small helpers to keep route handlers tidy. */

export function ok<T>(data: T, init?: number) {
  return NextResponse.json(data, { status: init ?? 200 })
}

export function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export function notFound(entity = 'Data') {
  return NextResponse.json({ error: `${entity} tidak ditemukan` }, { status: 404 })
}

export function parseId(v: string): number | null {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

export function asString(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const t = v.trim()
  return t.length ? t : undefined
}

export function asInt(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v)
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    if (Number.isFinite(n)) return Math.round(n)
  }
  return null
}

export function asFloatOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function asDateOrNull(v: unknown): string | null {
  const s = asString(v)
  if (!s) return null
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null
}

export function handleDbError(e: unknown) {
  const msg = e instanceof Error ? e.message : 'Terjadi kesalahan'
  if (msg.includes('Unique constraint')) {
    return bad('Data dengan kode/NIS/nomor tersebut sudah ada', 409)
  }
  console.error('[api]', msg)
  return bad('Terjadi kesalahan pada server', 500)
}

/**
 * Guard manajemen akun: hanya admin/operator (superadmin) yang boleh.
 * Klien mengirim header `x-user-id` berisi id user yang sedang masuk.
 */
export async function requireAdminUser(req: Request) {
  const user = await requireUser(req)
  if (!user) return null
  if (user.role !== 'admin' && user.role !== 'operator') return null
  return user
}

/** Ambil user yang sedang masuk (dari header x-user-id) — peran apa pun. */
export async function requireUser(req: Request) {
  const id = req.headers.get('x-user-id') ?? ''
  if (!id) return null
  const user = await db.user.findUnique({ where: { id } })
  return user ?? null
}

/** parse JSON array id kelas (angka) dengan aman; invalid → null (semua kelas) */
export function parseAllowedClasses(raw: string | null | undefined): number[] | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v)) return null
    const ids = v
      .map((x) => Number(x))
      .filter((n) => Number.isInteger(n) && n > 0)
    return [...new Set(ids)]
  } catch {
    return null
  }
}

/**
 * Id kelas yang boleh dibuka user: null = semua kelas.
 * Pembatasan kelas hanya berlaku untuk role "guru".
 */
export function allowedClassIdsForUser(user: { role: string; allowedClasses: string | null } | null): number[] | null {
  if (!user || user.role !== 'guru') return null
  const ids = parseAllowedClasses(user.allowedClasses)
  return ids // null = tidak dibatasi; [] = tidak ada kelas
}

/**
 * Guard kelas untuk endpoint yang menerima classId:
 * guru hanya boleh membuka kelas yang diampu (diberi operator/kepsek).
 * Return pesan error bila ditolak, atau null bila boleh.
 */
export async function classAccessError(req: Request, classId: number): Promise<string | null> {
  if (!classId) return null
  const user = await requireUser(req)
  if (!user) return null // sesi lama tanpa header — jangan blok (kompatibilitas)
  const allowed = allowedClassIdsForUser(user)
  if (allowed === null) return null
  if (allowed.includes(classId)) return null
  return 'Anda hanya dapat membuka kelas yang diampu oleh Anda'
}

/**
 * Guard untuk endpoint berbasis studentId: pastikan semua siswa berada di
 * kelas yang diampu guru. Return pesan error bila ditolak, null bila boleh.
 */
export async function studentAccessError(req: Request, studentIds: number[]): Promise<string | null> {
  if (!studentIds.length) return null
  const user = await requireUser(req)
  if (!user) return null
  const allowed = allowedClassIdsForUser(user)
  if (allowed === null) return null
  if (!allowed.length) return 'Anda hanya dapat membuka kelas yang diampu oleh Anda'
  const n = await db.student.count({
    where: { id: { in: studentIds }, classId: { notIn: allowed } },
  })
  return n > 0 ? 'Anda hanya dapat membuka kelas yang diampu oleh Anda' : null
}

/** Validasi pas foto (data URL) → string aman | null (hapus) | undefined (abaikan) */
export function asPhotoUrl(v: unknown): string | null | undefined {
  if (v === undefined) return undefined
  if (v === null || v === '') return null
  if (typeof v !== 'string') return undefined
  if (!v.startsWith('data:image/')) return undefined
  if (v.length > 700_000) return undefined
  return v
}

/** Validasi skor ijazah (JSON string mapel→nilai 0..100) → string aman | null | undefined (abaikan) */
export function asIjazahScores(v: unknown): string | null | undefined {
  if (v === undefined) return undefined
  if (v === null || v === '') return null
  if (typeof v !== 'string' || v === '{}') return v === '{}' ? null : undefined
  try {
    const obj = JSON.parse(v) as Record<string, unknown>
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return undefined
    const clean: Record<string, number> = {}
    for (const [k, val] of Object.entries(obj)) {
      if (!k.trim()) continue
      const n = Number(val)
      if (!Number.isFinite(n)) continue
      clean[k.trim()] = Math.round(Math.min(100, Math.max(0, n)) * 10) / 10
    }
    return Object.keys(clean).length ? JSON.stringify(clean) : null
  } catch {
    return undefined
  }
}

/** Satu baris kemajuan kelas (Buku Induk seksi E) */
export interface ClassProgressInput {
  classLevel: number
  academicYear: string | null
  result: string | null
  decisionDate: string | null
}

const PROGRESS_RESULTS = new Set(['naik', 'tinggal', 'lulus', 'tidak-lulus'])

/** Validasi array classProgress → daftar aman | null (tidak dikirim) */
export function parseClassProgressInput(v: unknown): ClassProgressInput[] | null {
  if (v === undefined) return null
  if (!Array.isArray(v)) return null
  const out: ClassProgressInput[] = []
  for (const item of v) {
    if (typeof item !== 'object' || item === null) continue
    const r = item as Record<string, unknown>
    const level = asInt(r.classLevel)
    if (!level || level < 1 || level > 6) continue
    const result = asString(r.result)
    out.push({
      classLevel: level,
      academicYear: asString(r.academicYear) ?? null,
      result: result && PROGRESS_RESULTS.has(result) ? result : null,
      decisionDate: asDateOrNull(r.decisionDate),
    })
  }
  return out
}
