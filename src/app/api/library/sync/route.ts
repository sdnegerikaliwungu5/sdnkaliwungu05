import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt } from '@/lib/api-helpers'
import { today } from '@/lib/library/date'
import { createLoan, createVisit, returnLoan, type Stamp } from '@/lib/library/ops'

/**
 * POST { ops } → terapkan catatan mode pengunjung sesuai urutan kejadiannya.
 * Aman dikirim ulang: tiap catatan punya id unik dari perangkat.
 * Catatan yang ditolak aturan dijawab per baris; galat server menggagalkan
 * seluruh permintaan agar perangkat mencoba lagi nanti.
 */
export async function POST(req: Request) {
  try {
    const { ops } = await req.json()
    if (!Array.isArray(ops) || ops.length > 100) return bad('Data sinkronisasi tidak valid')

    const results: { id: string; error?: string }[] = []
    for (const op of ops) {
      const id = asString(op?.id)
      if (!id) continue
      results.push({ id, error: await apply(id.slice(0, 60), op) })
    }
    return ok({ results })
  } catch (e) {
    return handleDbError(e)
  }
}

/** → pesan penolakan, atau undefined bila tersimpan (termasuk sudah pernah tersimpan) */
async function apply(id: string, op: Record<string, unknown>): Promise<string | undefined> {
  const date = String(op.date ?? '')
  const time = String(op.time ?? '')
  // jam perangkat yang salah tidak boleh menghasilkan tanggal di masa depan
  const stamp: Stamp = {
    clientId: id,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today() ? date : today(),
    time: /^\d{2}:\d{2}$/.test(time) ? time : '00:00',
  }
  const data = (op.data ?? {}) as Record<string, unknown>

  if (op.type === 'borrow') {
    if (await db.bookLoan.findUnique({ where: { clientId: id }, select: { id: true } })) return
    const result = await createLoan(data, stamp)
    return 'error' in result ? result.error : undefined
  }

  if (op.type === 'return') {
    const ref = asString(data.loanClientId)
    const loan = ref
      ? await db.bookLoan.findUnique({ where: { clientId: ref } })
      : await db.bookLoan.findUnique({ where: { id: asInt(data.loanId) ?? 0 } })
    if (!loan) return 'Data peminjaman tidak ditemukan'
    if (loan.status === 'kembali') return
    const result = await returnLoan(loan.id, stamp.date)
    return 'error' in result ? result.error : undefined
  }

  if (op.type === 'visit') {
    if (await db.libraryVisit.findUnique({ where: { clientId: id }, select: { id: true } })) return
    const result = await createVisit(data, stamp, await archiveYearFor(String(op.at ?? '')))
    return 'error' in result ? result.error : undefined
  }

  return 'Jenis catatan tidak dikenal'
}

/** kunjungan yang terjadi sebelum ganti tahun pelajaran tetap masuk arsip tahun lalu */
async function archiveYearFor(at: string): Promise<string | null> {
  const school = await db.school.findUnique({ where: { id: 'school' } })
  if (!school?.visitsArchivedAt || !at || at >= school.visitsArchivedAt) return null
  const start = Number(school.academicYear.slice(0, 4))
  return start ? `${start - 1}/${start}` : null
}
