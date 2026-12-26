import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import { today } from '@/lib/library/date'
import { createVisit } from '@/lib/library/ops'

/**
 * GET → 30 kunjungan terakhir yang belum diarsipkan, jumlah pengunjung hari ini,
 * dan daftar arsip. GET ?year=2025/2026 → seluruh kunjungan arsip tahun itu.
 */
export async function GET(req: Request) {
  try {
    const year = new URL(req.url).searchParams.get('year')
    const order = [{ date: 'desc' as const }, { time: 'desc' as const }, { id: 'desc' as const }]
    if (year) return ok({ data: await db.libraryVisit.findMany({ where: { archivedYear: year }, orderBy: order }) })

    const [data, sum, groups] = await Promise.all([
      db.libraryVisit.findMany({ where: { archivedYear: null }, orderBy: order, take: 30 }),
      db.libraryVisit.aggregate({ where: { date: today() }, _sum: { count: true } }),
      db.libraryVisit.groupBy({ by: ['archivedYear'], where: { archivedYear: { not: null } }, _sum: { count: true }, _count: { _all: true } }),
    ])
    const archives = groups
      .map((g) => ({ year: g.archivedYear!, visits: g._count._all, people: g._sum.count ?? 0 }))
      .sort((a, b) => b.year.localeCompare(a.year))
    return ok({ data, today: sum._sum.count ?? 0, archives })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST { kind: 'individu'|'rombongan', name, detail?, count?, purpose? } */
export async function POST(req: Request) {
  try {
    const result = await createVisit(await req.json())
    if ('error' in result) return bad(result.error, result.status)
    return ok(result.visit, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
