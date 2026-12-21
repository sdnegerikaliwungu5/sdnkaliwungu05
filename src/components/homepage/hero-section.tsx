'use client'

import { motion } from 'framer-motion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuthUI } from '@/lib/auth-store'
import {
  DoodleUnderline,
  DoodleStar,
  DoodleHeart,
  FloatingDoodle,
  HandwrittenText,
} from '@/components/ui/doodles'

const mockStats = [
  { label: 'Siswa Aktif', value: '512', chip: 'bg-blue-100 text-blue-700' },
  { label: 'Guru & Pegawai', value: '34', chip: 'bg-teal-100 text-teal-700' },
  { label: 'Kehadiran', value: '93%', chip: 'bg-emerald-100 text-emerald-700' },
]

const mockAttendance = [
  { name: 'Aisyah Putri', status: 'Hadir', chip: 'bg-emerald-100 text-emerald-700' },
  { name: 'Bagas Pratama', status: 'Sakit', chip: 'bg-amber-100 text-amber-700' },
  { name: 'Citra Lestari', status: 'Hadir', chip: 'bg-emerald-100 text-emerald-700' },
]

const chartBars = [
  'h-8', 'h-12', 'h-6', 'h-14', 'h-10', 'h-16', 'h-11',
]

export function HeroSection() {
  const { openLogin } = useAuthUI()

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-amber-50/30 pb-16 pt-16 md:pb-24 md:pt-28 lg:pb-28 lg:pt-32">
      {/* Decorative background — light brand tint */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 top-10 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl" />
        <div className="absolute -right-40 top-32 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl" />
        <div className="absolute left-1/2 -top-20 h-56 w-56 -translate-x-1/2 rounded-full bg-amber-100/50 blur-3xl" />
        {/* Subtle brand dot pattern */}
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage: 'radial-gradient(circle, #5163c4 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        {/* Bottom fade overlay */}
        <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-amber-50/40 to-transparent" />
      </div>

      {/* Floating doodles — kept minimal (brand + rose accents) */}
      <FloatingDoodle className="left-[5%] top-[12%]" delay={0}>
        <DoodleStar color="#617CD1" size="28px" />
      </FloatingDoodle>
      <FloatingDoodle className="right-[8%] top-[8%]" delay={1.2}>
        <DoodleHeart color="#f43f5e" size="26px" />
      </FloatingDoodle>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left: Copy */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="text-center lg:text-left"
          >
            {/* Badge */}
            <div className="mb-6 inline-block">
              <Badge
                variant="secondary"
                className="rounded-full border border-brand-200 bg-brand-100 px-4 py-1.5 text-sm font-medium text-brand-700 shadow-sm"
              >
                Platform Manajemen Sekolah
              </Badge>
            </div>

            {/* Headline */}
            <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 md:text-5xl lg:text-[3.5rem]">
              Kelola Sekolah{' '}
              <span className="relative inline-block">
                <span className="text-brand-600">Lebih Mudah</span>
                <DoodleUnderline color="#617CD1" width="100%" className="mt-1" />
              </span>
            </h1>

            {/* Subtitle */}
            <div className="relative mt-6">
              <p className="mx-auto max-w-xl text-balance text-lg leading-relaxed text-slate-600 lg:mx-0 lg:text-xl">
                Lahseko membantu guru dan staf sekolah mengelola kegiatan
                sehari-hari. Dari data siswa, absensi, nilai, hingga perpustakaan —
                semua dalam satu platform yang mudah digunakan.
              </p>
              {/* Handwritten annotation near subtitle */}
              <HandwrittenText className="absolute -right-8 bottom-0 -rotate-2 text-lg font-bold text-warm-deep whitespace-nowrap hidden lg:block">
                gampang banget!
              </HandwrittenText>
            </div>

            {/* CTA Buttons */}
            <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
              <Button
                size="lg"
                onClick={openLogin}
                className="h-13 w-full rounded-xl bg-brand-600 px-8 text-base font-semibold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-600/30 sm:w-auto"
              >
                Mulai Gratis
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-13 w-full rounded-xl border-border bg-white px-8 text-base font-medium text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow-md sm:w-auto"
                asChild
              >
                <a href="#fitur">Lihat Fitur</a>
              </Button>
            </div>

            {/* Trust indicators */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 lg:justify-start">
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                Gratis selamanya
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                Tanpa kartu kredit
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                Setup 5 menit
              </span>
            </div>

            {/* Social proof — mini avatars */}
            <div className="mt-5 hidden items-center gap-3 lg:flex">
              <div className="flex -space-x-2">
                {[
                  { initials: 'SR', bg: 'bg-brand-500' },
                  { initials: 'AF', bg: 'bg-emerald-500' },
                  { initials: 'DS', bg: 'bg-rose-400' },
                  { initials: 'EK', bg: 'bg-amber-500' },
                  { initials: 'RW', bg: 'bg-violet-500' },
                ].map((a, i) => (
                  <div key={i} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white ${a.bg} text-[10px] font-bold text-white shadow-sm`}>
                    {a.initials}
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                <span className="font-semibold text-slate-700">2.000+</span> guru sudah bergabung
              </p>
            </div>
          </motion.div>

          {/* Right: App preview mock */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.2 }}
            className="relative"
          >
            <div
              role="img"
              aria-label="Pratinjau tampilan dasbor Lahseko: ringkasan siswa, guru, dan kehadiran hari ini"
              className="group relative overflow-hidden rounded-3xl border border-border/70 bg-white shadow-2xl shadow-brand-600/15 transition-shadow duration-500 hover:shadow-brand-600/25"
            >
              {/* Top brand accent line */}
              <div className="absolute left-0 right-0 top-0 h-1.5 bg-gradient-to-r from-brand-700 via-brand-500 to-brand-400" />

              {/* Browser chrome */}
              <div className="flex items-center gap-1.5 border-b border-border/60 bg-brand-50/50 px-5 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                <span className="ml-3 rounded-md bg-white px-3 py-0.5 text-[10px] font-medium text-slate-400 shadow-sm">
                  app.lahseko.id
                </span>
              </div>

              {/* App content */}
              <div className="space-y-4 p-5 sm:p-6">
                {/* Greeting */}
                <div>
                  <p className="text-sm font-bold text-slate-800 sm:text-base">Selamat pagi, Bu Sari</p>
                  <div className="mt-0.5">
                    <DoodleUnderline color="#617CD1" width="130px" />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">Senin, 24 November 2025 · SDN 3 Bandung</p>
                </div>

                {/* Stat chips */}
                <div className="grid grid-cols-3 gap-2.5">
                  {mockStats.map((s) => (
                    <div key={s.label} className="rounded-xl border border-border/60 bg-white p-2.5 shadow-sm">
                      <div className={`mb-1.5 flex h-6 w-6 items-center justify-center rounded-lg ${s.chip}`}>
                        <span className="h-2 w-2 rounded-[3px] bg-current" />
                      </div>
                      <p className="text-sm font-bold text-slate-800 sm:text-base">{s.value}</p>
                      <p className="text-[10px] leading-tight text-slate-400">{s.label}</p>
                    </div>
                  ))}
                </div>

                {/* Mini bar chart */}
                <div className="rounded-xl border border-border/60 bg-gradient-to-b from-brand-50/60 to-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-slate-600">Tren Kehadiran</p>
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[9px] font-bold text-brand-700">7 hari</span>
                  </div>
                  <div className="flex h-16 items-end gap-1.5 sm:h-20">
                    {chartBars.map((h, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-t-md ${h} ${i === 5 ? 'bg-amber-400/80' : i >= 3 ? 'bg-brand-500/80' : 'bg-brand-200'}`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                {/* Attendance rows */}
                <div className="space-y-1.5">
                  {mockAttendance.map((row) => (
                    <div key={row.name} className="flex items-center justify-between rounded-lg border border-border/50 bg-white px-3 py-2">
                      <span className="text-xs font-medium text-slate-600">{row.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${row.chip}`}>{row.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {/* Decorative shadow underneath */}
            <div className="mx-auto mt-6 h-10 w-3/4 rounded-full bg-gradient-to-r from-transparent via-brand-200/50 to-transparent blur-2xl" />

            {/* Floating stat card — positioned over the preview */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.8 }}
              className="absolute -bottom-4 -left-4 rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-xl shadow-emerald-100/50 sm:-left-8 sm:p-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
                  <svg className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Absensi Hari Ini</p>
                  <p className="text-lg font-bold text-emerald-600">93%</p>
                </div>
              </div>
            </motion.div>

            {/* Floating notification card */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 1.0 }}
              className="absolute -right-2 top-4 rounded-2xl border border-brand-100 bg-white p-3 shadow-xl shadow-brand-100/60 sm:-right-6 sm:p-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
                  <svg className="h-5 w-5 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Pengumuman</p>
                  <p className="text-sm font-semibold text-slate-900">3 baru hari ini</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
