import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt } from '@/lib/api-helpers'
import { today, nowTime } from '@/lib/library/date'

/** GET → 30 kunjungan terakhir + jumlah pengunjung hari ini */
export async function GET() {
  try {
    const [data, sum] = await Promise.all([
      db.libraryVisit.findMany({ orderBy: [{ date: 'desc' }, { id: 'desc' }], take: 30 }),
      db.libraryVisit.aggregate({ where: { date: today() }, _sum: { count: true } }),
    ])
    return ok({ data, today: sum._sum.count ?? 0 })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST { kind: 'individu'|'rombongan', name, detail?, count?, purpose? } */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const kind = b.kind === 'rombongan' ? 'rombongan' : 'individu'
    const name = asString(b.name)?.slice(0, 80)
    if (!name) return bad(kind === 'rombongan' ? 'Kelas wajib dipilih' : 'Nama wajib diisi')
    const count = kind === 'rombongan' ? asInt(b.count) : 1
    if (!count || count < 1 || count > 500) return bad('Jumlah pengunjung tidak valid')

    const visit = await db.libraryVisit.create({
      data: {
        kind,
        name,
        count,
        detail: asString(b.detail)?.slice(0, 80) ?? null,
        purpose: asString(b.purpose)?.slice(0, 80) ?? null,
        date: today(),
        time: nowTime(),
      },
    })
    return ok(visit, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
