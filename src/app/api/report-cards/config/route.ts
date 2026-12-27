import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import {
  DEFAULT_WEIGHTS,
  DEFAULT_PREDICATES,
  validPredicates,
  type RaporWeights,
  type PredicateThresholds,
} from '@/lib/grade-math'

/**
 * Pengaturan rapor (singleton RaporConfig):
 * - bobot nilai akhir LM / ASTS / ASAS,
 * - rentang predikat capaian kompetensi (sangat baik / baik / cukup).
 * GET  → pengaturan saat ini.
 * PATCH → simpan bobot dan/atau rentang predikat (field opsional).
 */

function currentWeights(cfg: { lmWeight: number; astsWeight: number; asasWeight: number } | null): RaporWeights {
  return {
    lm: cfg?.lmWeight ?? DEFAULT_WEIGHTS.lm,
    asts: cfg?.astsWeight ?? DEFAULT_WEIGHTS.asts,
    asas: cfg?.asasWeight ?? DEFAULT_WEIGHTS.asas,
  }
}

function currentPredicates(
  cfg: { predSangatBaik: number; predBaik: number; predCukup: number } | null
): PredicateThresholds {
  return {
    sangatBaik: cfg?.predSangatBaik ?? DEFAULT_PREDICATES.sangatBaik,
    baik: cfg?.predBaik ?? DEFAULT_PREDICATES.baik,
    cukup: cfg?.predCukup ?? DEFAULT_PREDICATES.cukup,
  }
}

export async function GET() {
  try {
    const cfg = await db.raporConfig.findUnique({ where: { id: 'rapor' } })
    return ok({
      ...currentWeights(cfg),
      predicates: currentPredicates(cfg),
      raporDate: cfg?.raporDate ?? null,
    })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function PATCH(req: Request) {
  try {
    const b = await req.json()

    /* ---- tanggal rapor ('' = ikut tanggal cetak) ---- */
    if (typeof b.raporDate === 'string') {
      if (b.raporDate && !/^\d{4}-\d{2}-\d{2}$/.test(b.raporDate)) return bad('Tanggal tidak valid')
      const raporDate = b.raporDate || null
      await db.raporConfig.upsert({ where: { id: 'rapor' }, update: { raporDate }, create: { id: 'rapor', raporDate } })
      return ok({ raporDate })
    }

    /* ---- bobot LM / ASTS / ASAS (opsional) ---- */
    const parse = (v: unknown): number | null => {
      const n = typeof v === 'number' ? v : Number(v)
      if (!Number.isFinite(n) || n < 0 || n > 100) return null
      return n
    }
    const wantsWeights = b.lm !== undefined || b.asts !== undefined || b.asas !== undefined
    let weights: RaporWeights | null = null
    if (wantsWeights) {
      const existing = await db.raporConfig.findUnique({ where: { id: 'rapor' } })
      const cur = currentWeights(existing)
      const lm = parse(b.lm ?? cur.lm)
      const asts = parse(b.asts ?? cur.asts)
      const asas = parse(b.asas ?? cur.asas)
      if (lm === null || asts === null || asas === null) {
        return bad('Bobot harus berupa angka 0–100')
      }
      if (lm + asts + asas <= 0) {
        return bad('Minimal satu bobot harus lebih dari 0')
      }
      weights = { lm, asts, asas }
    }

    /* ---- rentang predikat capaian (opsional) ---- */
    const wantsPredicates =
      b.predicates !== undefined ||
      b.sangatBaik !== undefined ||
      b.baik !== undefined ||
      b.cukup !== undefined
    let predicates: PredicateThresholds | null = null
    if (wantsPredicates) {
      const existing = await db.raporConfig.findUnique({ where: { id: 'rapor' } })
      const cur = currentPredicates(existing)
      const src = (b.predicates ?? b) as Record<string, unknown>
      const num = (v: unknown): number | null => {
        const n = typeof v === 'number' ? v : Number(v)
        return Number.isFinite(n) ? n : null
      }
      const sangatBaik = num(src.sangatBaik ?? cur.sangatBaik)
      const baik = num(src.baik ?? cur.baik)
      const cukup = num(src.cukup ?? cur.cukup)
      if (sangatBaik === null || baik === null || cukup === null) {
        return bad('Rentang predikat harus berupa angka')
      }
      predicates = { sangatBaik, baik, cukup }
      if (!validPredicates(predicates)) {
        return bad('Rentang tidak valid — pastikan: Cukup < Baik < Sangat Baik ≤ 100 (minimal 0)')
      }
    }

    if (!weights && !predicates) return bad('Tidak ada perubahan untuk disimpan')

    const cfg = await db.raporConfig.upsert({
      where: { id: 'rapor' },
      update: {
        ...(weights ? { lmWeight: weights.lm, astsWeight: weights.asts, asasWeight: weights.asas } : {}),
        ...(predicates
          ? { predSangatBaik: predicates.sangatBaik, predBaik: predicates.baik, predCukup: predicates.cukup }
          : {}),
      },
      create: {
        id: 'rapor',
        lmWeight: weights?.lm ?? DEFAULT_WEIGHTS.lm,
        astsWeight: weights?.asts ?? DEFAULT_WEIGHTS.asts,
        asasWeight: weights?.asas ?? DEFAULT_WEIGHTS.asas,
        predSangatBaik: predicates?.sangatBaik ?? DEFAULT_PREDICATES.sangatBaik,
        predBaik: predicates?.baik ?? DEFAULT_PREDICATES.baik,
        predCukup: predicates?.cukup ?? DEFAULT_PREDICATES.cukup,
      },
    })
    return ok({ ...currentWeights(cfg), predicates: currentPredicates(cfg) })
  } catch (e) {
    return handleDbError(e)
  }
}
