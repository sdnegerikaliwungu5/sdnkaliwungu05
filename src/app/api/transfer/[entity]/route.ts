import { db } from '@/lib/db'
import { ok, bad, handleDbError, requireUser, allowedClassIdsForUser } from '@/lib/api-helpers'
import { canAccessModule } from '@/lib/modules'
import { ENTITIES, type EntityKey, type Row } from '@/lib/transfer/spec'
import { HANDLERS, type Ctx } from '@/lib/transfer/server'

export const maxDuration = 60
const MAX_ROWS = 2000

async function open(req: Request, params: Promise<{ entity: string }>) {
  const { entity } = await params
  if (!Object.hasOwn(ENTITIES, entity)) return { error: bad('Jenis data tidak dikenal', 404) }
  const key = entity as EntityKey
  const user = await requireUser(req)
  if (!user) return { error: bad('Silakan masuk kembali', 401) }
  let modules: string[] | null = null
  try {
    modules = user.allowedModules ? (JSON.parse(user.allowedModules) as string[]) : null
  } catch {
    modules = []
  }
  // profil sekolah hanya untuk admin/operator
  const admin = user.role === 'admin' || user.role === 'operator'
  if (!canAccessModule(modules, ENTITIES[key].module) || (key === 'school' && !admin)) {
    return { error: bad('Anda tidak punya akses ke data ini', 403) }
  }
  const ctx: Ctx = { classIds: allowedClassIdsForUser(user), params: new URL(req.url).searchParams }
  return { key, ctx }
}

/** GET /api/transfer/:entity — semua baris untuk diekspor */
export async function GET(req: Request, { params }: { params: Promise<{ entity: string }> }) {
  try {
    const { key, ctx, error } = await open(req, params)
    if (error) return error
    const rows = await HANDLERS[key].rows(ctx)
    const columns = ENTITIES[key].columns
    return ok({ rows: rows.map((r) => Object.fromEntries(columns.map((c) => [c.key, r[c.key] ?? '']))) })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/transfer/:entity — { rows, dryRun } ; data tidak pernah dihapus */
export async function POST(req: Request, { params }: { params: Promise<{ entity: string }> }) {
  try {
    const { key, ctx, error } = await open(req, params)
    if (error) return error
    const b = await req.json()
    const rows: Row[] = Array.isArray(b.rows) ? b.rows : []
    if (!rows.length) return bad('Berkas tidak berisi data')
    if (rows.length > MAX_ROWS) return bad(`Maksimal ${MAX_ROWS} baris per impor`)
    const clean = rows.map((r) => Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, String(v ?? '')])))
    const { ops, ...result } = await HANDLERS[key].plan(clean, ctx)
    if (!b.dryRun && ops.length) await db.$transaction(ops.map((op) => op()))
    return ok(result)
  } catch (e) {
    return handleDbError(e)
  }
}
