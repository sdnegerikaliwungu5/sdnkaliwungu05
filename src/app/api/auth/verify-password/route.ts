import { ok, bad, handleDbError, requireUser } from '@/lib/api-helpers'
import { verifyPassword } from '@/lib/password'

/**
 * POST { password } → cek sandi akun yang sedang masuk (kunci mode pengunjung).
 * Sandi salah dijawab 403, bukan 401, agar aplikasi tidak menganggap sesi berakhir.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    if (!user) return bad('Akun tidak ditemukan', 403)
    const { password } = await req.json()
    if (typeof password !== 'string' || !verifyPassword(password, user.password)) {
      await new Promise((r) => setTimeout(r, 800)) // perlambat tebak-tebakan sandi
      return bad('Sandi salah', 403)
    }
    return ok({ success: true })
  } catch (e) {
    return handleDbError(e)
  }
}
