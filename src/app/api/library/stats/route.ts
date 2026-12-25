import { db } from '@/lib/db'
import { ok, handleDbError } from '@/lib/api-helpers'
import { today } from '@/lib/library/date'
import { buildSeries } from '@/lib/library/stats'

/** GET /api/library/stats?range=7|30|365 */
export async function GET(req: Request) {
  try {
    const raw = Number(new URL(req.url).searchParams.get('range'))
    const range = raw === 7 || raw === 365 ? raw : 30
    const now = today()
    const since = `${Number(now.slice(0, 4)) - 1}-${now.slice(5, 7)}-01`
    const [loans, visits] = await Promise.all([
      db.bookLoan.findMany({ where: { borrowDate: { gte: since } }, select: { borrowDate: true } }),
      db.libraryVisit.findMany({ where: { date: { gte: since } }, select: { date: true, count: true } }),
    ])
    return ok({ points: buildSeries(now, range, loans.map((l) => l.borrowDate), visits) })
  } catch (e) {
    return handleDbError(e)
  }
}
