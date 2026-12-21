import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, asDateOrNull } from '@/lib/api-helpers'

/** GET /api/finance?month=YYYY-MM&type=&category= → transactions + summary */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const month = url.searchParams.get('month') ?? '' // YYYY-MM
    const type = url.searchParams.get('type') ?? ''
    const category = url.searchParams.get('category') ?? ''

    const where: Record<string, unknown> = {}
    if (month) where.date = { startsWith: month }
    if (type) where.type = type
    if (category) where.category = category

    const transactions = await db.financeTransaction.findMany({ where, orderBy: { date: 'desc' } })
    const income = transactions.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0)
    const expense = transactions.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0)

    // monthly series for the chart (this year)
    const year = month ? month.slice(0, 4) : String(new Date().getFullYear())
    const allYear = await db.financeTransaction.findMany({ where: { date: { startsWith: year } } })
    const series: { month: string; income: number; expense: number }[] = []
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
    for (let m = 0; m < 12; m++) {
      const mm = `${year}-${String(m + 1).padStart(2, '0')}`
      const rows = allYear.filter((t) => t.date.startsWith(mm))
      series.push({
        month: monthNames[m],
        income: rows.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0),
        expense: rows.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0),
      })
    }

    return ok({ data: transactions, summary: { income, expense, balance: income - expense, count: transactions.length }, series })
  } catch (e) {
    return handleDbError(e)
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const type = asString(b.type)
    const description = asString(b.description)
    const amount = asInt(b.amount)
    if (!type || !['income', 'expense'].includes(type)) return bad('Jenis transaksi tidak valid')
    if (!description) return bad('Keterangan wajib diisi')
    if (!amount || amount <= 0) return bad('Jumlah harus lebih dari 0')

    const transaction = await db.financeTransaction.create({
      data: {
        type,
        description,
        category: asString(b.category) ?? 'Lainnya',
        amount,
        date: asDateOrNull(b.date) ?? new Date().toISOString().slice(0, 10),
      },
    })
    return ok(transaction, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
