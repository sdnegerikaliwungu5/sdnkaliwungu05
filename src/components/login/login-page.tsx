'use client'

import { useState } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthUI, type AuthUser } from '@/lib/auth-store'
import { apiPost } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  DoodleStar,
  DoodleHeart,
  DoodleCircle,
  DoodleArrow,
  FloatingDoodle,
  HandwrittenText,
} from '@/components/ui/doodles'

export function LoginPage() {
  const { login, goHome } = useAuthUI()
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
      toast.success(`Selamat datang, ${res.user.name.split(' ')[0]}!`, {
        description: 'Semangat mengajar hari ini ya~',
      })
      login(res.user)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal masuk')
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] max-w-xl flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700 p-10 lg:flex xl:p-14">
        <div className="paper-dots pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -right-20 top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -left-16 bottom-32 h-56 w-56 rounded-full bg-warm/20 blur-3xl" />

        <FloatingDoodle className="left-10 top-28" delay={0}>
          <DoodleStar color="rgba(255,255,255,0.5)" size="26px" />
        </FloatingDoodle>
        <FloatingDoodle className="right-14 top-44" delay={1.2}>
          <DoodleHeart color="rgba(255,255,255,0.4)" size="30px" />
        </FloatingDoodle>
        <FloatingDoodle className="bottom-40 left-16" delay={0.7}>
          <DoodleCircle color="rgba(255,255,255,0.35)" size="34px" dashed />
        </FloatingDoodle>

        <div className="relative">
          <Image src="/logo-white.svg" alt="Lahseko" width={220} height={88} priority className="h-11 w-auto" />
        </div>

        <div className="relative">
          <p className="font-hand text-3xl leading-snug text-white/95 xl:text-4xl">
            Kelola sekolah jadi
            <br />
            lebih mudah & menyenangkan
            <span className="text-warm">~</span>
          </p>
          <div className="mt-5 flex items-center gap-3">
            <DoodleArrow color="rgba(255,255,255,0.6)" size="30px" className="rotate-[135deg]" />
            <p className="max-w-xs text-sm leading-relaxed text-white/70">
              Absensi, nilai, rapor, tabungan, sampai surat sekolah — semua beres dari satu tempat.
            </p>
          </div>
        </div>

        <div className="relative space-y-3">
          {[
            { name: 'Bu Sari', role: 'Guru Kelas 6A', quote: 'Absen 30 anak sekarang cuma 2 menit!' },
            { name: 'Pak Hendra', role: 'Operator Sekolah', quote: 'Laporan keuangan rapi, kepala sekolah senang.' },
          ].map((t) => (
            <div key={t.name} className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-sm text-white/90">&ldquo;{t.quote}&rdquo;</p>
              <p className="mt-1.5 text-xs text-white/60">
                {t.name} · {t.role}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-10">
        <button
          onClick={goHome}
          className="absolute left-5 top-5 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-slate-800 sm:left-10 sm:top-8"
        >
          <ArrowLeft className="h-4 w-4" />
          Beranda
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="w-full max-w-[400px]"
        >
          <div className="mb-8 lg:hidden">
            <Image src="/logo.svg" alt="Lahseko" width={180} height={72} className="h-9 w-auto" priority />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Selamat datang kembali 👋
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Masuk untuk melanjutkan pekerjaan hari ini.{' '}
            <HandwrittenText className="text-base text-brand-500 -rotate-1">semangat!</HandwrittenText>
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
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
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="h-11 rounded-xl pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-xl bg-brand-600 text-sm font-semibold shadow-lg shadow-brand-600/25 transition-all hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-600/30 disabled:translate-y-0 disabled:opacity-60"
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

          <p className="mt-8 text-center text-xs text-muted-foreground">
            Butuh bantuan? Hubungi operator sekolah Anda.
          </p>
        </motion.div>
      </div>
    </div>
  )
}
