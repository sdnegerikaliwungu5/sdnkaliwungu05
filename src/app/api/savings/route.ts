import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, asDateOrNull } from '@/lib/api-helpers'

/**
 * GET /api/savings?q=&classId=
 * → students (Aktif) with computed balance + recent transactions
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const q = url.searchParams.get('q')?.trim() ?? ''
    const classId = asInt(url.searchParams.get('classId'))

    const students = await db.student.findMany({
      where: {
        status: 'Aktif',
        ...(classId ? { classId } : {}),
        ...(q ? { OR: [{ name: { contains: q } }, { nis: { contains: q } }] } : {}),
      },
      include: { classroom: { select: { name: true } } },
      orderBy: { name: 'asc' },
    })

    const txs = await db.savingsTransaction.findMany({
      where: { studentId: { in: students.map((s) => s.id) } },
      orderBy: { date: 'desc' },
    })

    const byStudent = new Map<number, typeof txs>()
    for (const t of txs) {
      const arr = byStudent.get(t.studentId) ?? []
      arr.push(t)
      byStudent.set(t.studentId, arr)
    }

    const data = students.map((s) => {
      const list = byStudent.get(s.id) ?? []
      const balance = list.reduce((a, t) => a + (t.type === 'setor' ? t.amount : -t.amount), 0)
      return {
        studentId: s.id,
        name: s.name,
        nis: s.nis,
        gender: s.gender,
        className: s.classroom?.name ?? '-',
        balance,
        lastTransaction: list[0]?.date ?? null,
        transactionCount: list.length,
        transactions: list.slice(0, 10).map((t) => ({
          id: t.id,
          type: t.type,
          amount: t.amount,
          note: t.note,
          date: t.date,
        })),
      }
    })

    const totalBalance = data.reduce((a, s) => a + s.balance, 0)
    const todayTx = txs.filter((t) => t.date === new Date().toISOString().slice(0, 10)).length
    return ok({ data, summary: { totalBalance, totalSavers: data.filter((s) => s.balance > 0).length, todayTx } })
  } catch (e) {
    return handleDbError(e)
  }
}

/** POST /api/savings { studentId, type, amount, note, date } */
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const studentId = asInt(b.studentId)
    const type = asString(b.type)
    const amount = asInt(b.amount)
    if (!studentId) return bad('Siswa wajib dipilih')
    if (!type || !['setor', 'tarik'].includes(type)) return bad('Jenis transaksi tidak valid')
    if (!amount || amount <= 0) return bad('Jumlah harus lebih dari 0')

    if (type === 'tarik') {
      const txs = await db.savingsTransaction.findMany({ where: { studentId } })
      const balance = txs.reduce((a, t) => a + (t.type === 'setor' ? t.amount : -t.amount), 0)
      if (amount > balance) return bad('Saldo tidak cukup untuk penarikan ini')
    }

    const transaction = await db.savingsTransaction.create({
      data: {
        studentId,
        type,
        amount,
        note: asString(b.note) ?? null,
        date: asDateOrNull(b.date) ?? new Date().toISOString().slice(0, 10),
      },
    })
    return ok(transaction, 201)
  } catch (e) {
    return handleDbError(e)
  }
}
