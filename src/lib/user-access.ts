import { MODULES } from '@/lib/modules'

/** Kunci modul yang sah — selalu mengikuti daftar modul, jadi modul baru tidak terlewat */
const MODULE_KEYS = new Set<string>(MODULES.map((m) => m.key))

/** `null` (semua modul) | array string → JSON string untuk disimpan; tidak valid → undefined */
export function parseAllowedModules(v: unknown): string | null | undefined {
  if (v === undefined) return undefined
  if (v === null) return null
  if (!Array.isArray(v)) return undefined
  const keys = v.filter((k): k is string => typeof k === 'string' && MODULE_KEYS.has(k))
  return JSON.stringify([...new Set(keys)])
}
