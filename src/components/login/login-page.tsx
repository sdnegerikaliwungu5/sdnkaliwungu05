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
import { DoodleUnderline, DoodleStar, FloatingDoodle, HandwrittenText } from '@/components/ui/doodles'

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
    <div className="flex min-h-screen flex-col bg-white lg:flex-row">
      {/* Panel brand (layar lebar) */}
      <aside className="relative hidden w-[44%] max-w-xl shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700 p-10 text-white lg:flex xl:p-14">
        <div className="paper-dots pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-white/5" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-warm/15 blur-2xl" aria-hidden="true" />
        <FloatingDoodle className="right-[12%] top-[18%]">
          <DoodleStar color="#ffffff" size="30px" />
        </FloatingDoodle>

        <div className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-base font-bold">{schoolName ?? 'Beranda sekolah'}</span>
        </div>

        <div className="relative">
          <p className="text-balance text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            Ruang kerja guru dan staf
          </p>
          <div className="mt-2">
            <DoodleUnderline color="#ffffff" width="240px" />
          </div>
          <p className="mt-6 max-w-sm text-lg leading-relaxed text-brand-50">
            Kelola data murid, absensi, nilai, rapor, dan pengumuman sekolah dari satu tempat.
          </p>
        </div>

        <HandwrittenText className="relative block -rotate-2 text-2xl text-white">
          Selamat bekerja, Bapak dan Ibu guru.
        </HandwrittenText>
      </aside>

      {/* Panel brand ringkas (HP) */}
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700 px-5 py-5 text-white lg:hidden">
        <div className="paper-dots pointer-events-none absolute inset-0" aria-hidden="true" />
        <p className="relative truncate text-lg font-bold">{schoolName ?? 'Beranda sekolah'}</p>
        <p className="relative text-sm text-brand-50">Ruang kerja guru dan staf</p>
      </div>

      {/* Formulir */}
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-amber-50/30 px-5 pb-10 pt-20 sm:px-10">
        <button
          type="button"
          onClick={goHome}
          className="absolute left-5 top-5 flex h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700 sm:left-10 sm:top-8"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke beranda
        </button>

        <div className="relative w-full max-w-[420px] overflow-hidden rounded-3xl border border-border/70 bg-white shadow-2xl shadow-brand-600/15">
          <div className="h-1.5 bg-gradient-to-r from-brand-700 via-brand-500 to-brand-400" aria-hidden="true" />
          <div className="p-6 sm:p-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Masuk</h1>
            <DoodleUnderline color="#617CD1" width="110px" />
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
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
                  className="h-11 rounded-xl text-base"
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
                    className="h-11 rounded-xl pr-11 text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:text-brand-700"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-xl bg-brand-600 text-base font-semibold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-600/30 disabled:opacity-60"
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
        </div>
      </main>
    </div>
  )
}
