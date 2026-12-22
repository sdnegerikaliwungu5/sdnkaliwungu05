import { db } from '@/lib/db'
import { ok, bad, handleDbError, asString, asInt, asDateOrNull, requireUser } from '@/lib/api-helpers'
import { buildLetterNumber, letterSettings, sequenceOf } from '@/lib/letter-sequence'

/** GET /api/letters/format?date= → pengaturan + nomor surat berikutnya */
export async function GET(req: Request) {
  try {
    const date = asDateOrNull(new URL(req.url).searchParams.get('date')) ?? new Date().toISOString().slice(0, 10)
    const { number, sequence } = await buildLetterNumber(date)
    return ok({ ...(await letterSettings()), next: number, sequence })
  } catch (e) {
    return handleDbError(e)
  }
}

/** PUT /api/letters/format — { format, digits, start } */
export async function PUT(req: Request) {
  try {
    if ((await requireUser(req))?.role === 'guru') return bad('Format nomor hanya dapat diubah operator', 403)
    const b = await req.json()
    const format = asString(b.format)
    if (!format || format.length > 100) return bad('Format nomor wajib diisi (maks. 100 karakter)')
    if (format.split('{NOMOR}').length !== 2) return bad('Format harus memuat tepat satu {NOMOR}')
    const digits = Math.min(6, Math.max(1, asInt(b.digits) ?? 3))
    const start = Math.max(1, asInt(b.start) ?? 1)
    // catat nomor urut surat lama memakai format sebelumnya agar tetap berlanjut
    const old = (await letterSettings()).format
    const legacy = await db.letter.findMany({ where: { sequence: null }, select: { id: true, number: true, date: true } })
    for (const l of legacy) {
      const sequence = sequenceOf({ number: l.number, sequence: null }, old, l.date.slice(0, 4))
      if (sequence) await db.letter.update({ where: { id: l.id }, data: { sequence } })
    }
    await db.school.update({
      where: { id: 'school' },
      data: { letterFormat: format, letterDigits: digits, letterStart: start, letterStartYear: new Date().getFullYear() },
    })
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
