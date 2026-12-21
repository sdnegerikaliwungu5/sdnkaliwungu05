'use client'

import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { useAuthUI } from '@/lib/auth-store'
import { FloatingDoodle, DoodleStar } from '@/components/ui/doodles'

export function CtaSection() {
  const { openLogin } = useAuthUI()

  return (
    <section className="bg-white py-20 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700 px-6 py-20 text-center shadow-2xl shadow-brand-600/25 md:px-12 md:py-24"
        >
          {/* Paper dot texture */}
          <div className="paper-dots pointer-events-none absolute inset-0" />

          {/* One floating doodle accent */}
          <FloatingDoodle className="right-[10%] top-[16%]" delay={1.5}>
            <DoodleStar color="rgba(255,255,255,0.3)" size="32px" />
          </FloatingDoodle>

          {/* Decorative circles */}
          <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-warm/15 blur-2xl" />

          <div className="relative">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-brand-100">
              Gratis & Tanpa Komitmen
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
              Siap Memulai?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-lg leading-relaxed text-brand-50/90">
              Daftarkan sekolah Anda dan mulai kelola dengan lebih mudah.
            </p>

            <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button
                size="lg"
                onClick={openLogin}
                className="h-12 rounded-xl bg-white px-8 text-base font-semibold text-brand-700 shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-50 hover:shadow-xl"
              >
                Daftar Sekarang — Gratis
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
