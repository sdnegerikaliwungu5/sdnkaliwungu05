'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye, EyeOff, Loader2, ArrowLeft, BookOpen } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthUI, type AuthUser } from '@/lib/auth-store'
import { apiPost } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { STYLES } from '@/components/school-home/school-home'

/** Nama sekolah untuk judul — memakai data publik yang sama dengan beranda. */
function useSchoolName() {
  const q = useQuery({
    queryKey: ['public-summary'],
    queryFn: async () => {
      const res = await fetch('/api/public/summary')
      if (!res.ok) throw new Error('Gagal memuat data')
      return res.json() as Promise<{ school: { name: string } }>
    },
    staleTime: 60_000,
  })
  return q.data?.school.name
}

export function LoginPage() {
  const { login, goHome } = useAuthUI()
  const schoolName = useSchoolName()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    try {
      const res = await apiPost<{ user: AuthUser }>('/auth/login', { email, password })
      toast.success(`Selamat datang, ${res.user.name.split(' ')[0]}`, {
        description: 'Semangat bekerja hari ini.',
      })
      login(res.user)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal masuk')
      setLoading(false)
    }
  }

  return (
    <div className="sekolah flex min-h-screen flex-col lg:flex-row">
      <style>{STYLES}</style>

      {/* Papan tulis (layar lebar) */}
      <aside className="relative hidden w-[44%] max-w-xl shrink-0 flex-col justify-between border-r-[10px] border-[#9a6b3a] bg-[var(--papan)] p-10 text-[var(--kapur)] shadow-[inset_0_0_80px_rgba(0,0,0,0.4)] lg:flex xl:p-14">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--merah)] text-white">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="judul text-lg font-bold">{schoolName ?? 'Beranda sekolah'}</span>
        </div>

        <div>
          <p className="font-hand text-5xl font-bold leading-[1.15] xl:text-6xl">
            Ruang kerja guru dan staf
          </p>
          <p className="mt-6 max-w-sm text-base leading-relaxed text-[var(--kapur)]/80">
            Kelola data murid, absensi, nilai, rapor, dan pengumuman sekolah dari satu tempat.
          </p>
        </div>

        <p className="font-hand text-2xl text-[var(--kapur)]/70">Selamat bekerja, Bapak dan Ibu guru.</p>
      </aside>

      {/* Papan tulis mini (HP) */}
      <div className="border-b-[8px] border-[#9a6b3a] bg-[var(--papan)] px-5 py-4 text-[var(--kapur)] lg:hidden">
        <p className="judul truncate text-lg font-bold">{schoolName ?? 'Beranda sekolah'}</p>
        <p className="font-hand text-xl text-[var(--kapur)]/80">Ruang kerja guru dan staf</p>
      </div>

      {/* Lembar formulir */}
      <main className="garis relative flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-10">
        <button
          onClick={goHome}
          className="absolute left-5 top-5 flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white hover:text-[var(--tinta)] sm:left-10 sm:top-8"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke beranda
        </button>

        <div className="w-full max-w-[420px] border-t-8 border-[var(--merah)] bg-white p-6 shadow-[0_2px_24px_rgba(30,58,138,0.14)] sm:p-8">
          <h1 className="judul text-3xl font-extrabold text-[var(--tinta)]">Masuk</h1>
          <p className="mt-1.5 text-base text-slate-600">
            Khusus guru dan operator sekolah. Gunakan email dan password dari operator.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-semibold">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sekolah.sch.id"
                autoComplete="email"
                className="h-11 text-base"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-semibold">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="h-11 pr-11 text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:text-slate-800"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-12 w-full rounded-lg bg-[var(--merah)] text-base font-bold text-white hover:bg-[#a81f2f] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Memeriksa akun…
                </>
              ) : (
                'Masuk'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Lupa password atau belum punya akun? Hubungi operator sekolah.
          </p>
        </div>
      </main>
    </div>
  )
}
