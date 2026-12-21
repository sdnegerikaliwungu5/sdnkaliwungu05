'use client'

import { motion } from 'framer-motion'
import { UserPlus, LayoutGrid, Rocket } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  DoodleUnderline,
  HandwrittenText,
} from '@/components/ui/doodles'

const steps: {
  num: string
  title: string
  desc: string
  icon: LucideIcon
  annotation?: string
  circle: string
  shadow: string
  iconColor: string
}[] = [
  {
    num: '1',
    title: 'Daftarkan Sekolah',
    desc: 'Isi data sekolah Anda dan buat akun. Gratis dan cepat, selesai dalam 5 menit.',
    icon: UserPlus,
    circle: 'bg-brand-600',
    shadow: 'shadow-brand-600/25',
    iconColor: 'text-brand-600',
  },
  {
    num: '2',
    title: 'Pilih Modul',
    desc: 'Pilih fitur yang sesuai kebutuhan sekolah Anda. Bisa ditambah kapan saja.',
    icon: LayoutGrid,
    circle: 'bg-emerald-500',
    shadow: 'shadow-emerald-500/25',
    iconColor: 'text-emerald-600',
  },
  {
    num: '3',
    title: 'Mulai Kelola',
    desc: 'Langsung gunakan untuk mengelola kegiatan sekolah sehari-hari.',
    icon: Rocket,
    annotation: 'Langsung pakai!',
    circle: 'bg-amber-500',
    shadow: 'shadow-amber-500/25',
    iconColor: 'text-amber-600',
  },
]

export function HowItWorksSection() {
  return (
    <section id="cara-kerja" className="relative scroll-mt-20 bg-white py-20 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-600">
            Cara Kerja
          </p>
          <div className="relative inline-block">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Mulai dalam 3 Langkah Mudah
            </h2>
            <div className="mx-auto mt-1">
              <DoodleUnderline color="#617CD1" width="280px" />
            </div>
          </div>
          <p className="mt-4 text-lg text-slate-500">
            Tidak perlu konfigurasi rumit. Langsung pakai.
          </p>
        </motion.div>

        {/* Steps */}
        <div className="mx-auto mt-16 grid max-w-4xl grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.5,
                  ease: 'easeOut',
                  delay: i * 0.15,
                }}
                className="relative flex flex-col items-center text-center"
              >
                {/* Connecting dashed line (desktop only, not on last item) */}
                {i < steps.length - 1 && (
                  <div className="absolute left-[calc(50%+2.5rem)] top-7 hidden h-0.5 w-[calc(100%-5rem)] md:block">
                    <div className="h-full w-full border-t-2 border-dashed border-brand-200" />
                  </div>
                )}

                {/* Step number circle */}
                <div
                  className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white shadow-lg transition-shadow duration-300 hover:shadow-xl ${step.circle} ${step.shadow}`}
                >
                  {step.num}
                </div>

                {/* Content */}
                <div className="mt-5 flex items-center gap-2">
                  <Icon className={`h-5 w-5 ${step.iconColor}`} />
                  <h3 className="text-lg font-bold text-slate-900">
                    {step.title}
                  </h3>
                </div>
                <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-slate-500">
                  {step.desc}
                </p>

                {/* Handwritten annotation (one per section) */}
                {step.annotation && (
                  <HandwrittenText className={`mt-3 -rotate-2 text-lg font-bold ${step.iconColor}`}>
                    {step.annotation}
                  </HandwrittenText>
                )}
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
