import { db } from '@/lib/db'
import { ok, handleDbError } from '@/lib/api-helpers'

/** GET /api/students/years — daftar tahun lulus & tahun mutasi yang benar-benar tersedia di data */
export async function GET() {
  try {
    const [gradRows, transferRows] = await Promise.all([
      db.student.findMany({
        where: { status: 'Lulus', graduateYear: { not: null } },
        select: { graduateYear: true },
        distinct: ['graduateYear'],
      }),
      db.student.findMany({
        where: { status: { in: ['Mutasi', 'Pindah', 'Keluar'] }, transferYear: { not: null } },
        select: { transferYear: true },
        distinct: ['transferYear'],
      }),
    ])
    const graduateYears = gradRows.map((r) => r.graduateYear!).sort((a, b) => b - a)
    const transferYears = transferRows.map((r) => r.transferYear!).sort((a, b) => b - a)
    return ok({ graduateYears, transferYears })
  } catch (e) {
    return handleDbError(e)
  }
}
