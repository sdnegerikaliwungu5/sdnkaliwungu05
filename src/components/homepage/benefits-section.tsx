'use client'

import { motion, type Variants } from 'framer-motion'
import { Sparkles, LayoutGrid, Shield, Heart, type LucideIcon } from 'lucide-react'
import {
  DoodleUnderline,
  HandwrittenText,
} from '@/components/ui/doodles'

interface Benefit {
  title: string
  desc: string
  icon: LucideIcon
  textColor: string
  iconBg: string
  annotation?: string
  annotationColor?: string
}

const benefits: Benefit[] = [
  {
    title: 'Mudah Dipelajari',
    desc: 'Tanpa pelatihan khusus. Guru bisa langsung menggunakannya. Tampilan yang sederhana membuat semua terasa familiar.',
    icon: Sparkles,
    textColor: 'text-brand-700',
    iconBg: 'bg-brand-100',
  },
  {
    title: 'Semua dalam Satu Tempat',
    desc: 'Data siswa, absensi, nilai, rapor — semua terhubung dalam satu platform. Tidak perlu lagi pindah-pindah aplikasi.',
    icon: LayoutGrid,
    textColor: 'text-emerald-600',
    iconBg: 'bg-emerald-100',
  },
  {
    title: 'Aman & Terpercaya',
    desc: 'Data sekolah Anda terlindungi dengan baik dan hanya bisa diakses oleh yang berwenang di sekolah.',
    icon: Shield,
    textColor: 'text-teal-600',
    iconBg: 'bg-teal-100',
  },
  {
    title: 'Dibuat untuk Guru',
    desc: 'Setiap fitur dirancang agar mudah dipahami. Kami mendengarkan masukan guru saat merancang setiap halaman.',
    icon: Heart,
    textColor: 'text-rose-600',
    iconBg: 'bg-rose-100',
    annotation: 'Khusus guru!',
    annotationColor: 'text-rose-500',
  },
]

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: 'easeOut', delay: i * 0.1 },
  }),
}

export function BenefitsSection() {
  return (
    <section className="relative bg-white py-20 md:py-24">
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
            Keunggulan
          </p>
          <div className="inline-block">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Mengapa Memilih Lahseko?
            </h2>
            <div className="mt-1 flex justify-center">
              <DoodleUnderline color="#617CD1" width="260px" />
            </div>
          </div>
          <p className="mt-5 text-lg text-slate-500">
            Dibuat khusus agar guru bisa fokus mengajar
          </p>
        </motion.div>

        {/* Benefits Grid */}
        <div className="mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
          {benefits.map((benefit, i) => {
            const Icon = benefit.icon
            return (
              <motion.div
                key={benefit.title}
                custom={i}
                variants={cardVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: '-40px' }}
                className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-8 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-600/10"
              >
                <div className="relative">
                  <div className="mb-1 flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${benefit.iconBg} transition-all duration-300 group-hover:scale-110`}>
                      <Icon className={`h-6 w-6 ${benefit.textColor} transition-transform duration-300 group-hover:scale-110`} />
                    </div>
                    {benefit.annotation && (
                      <HandwrittenText className={`text-lg font-bold -rotate-2 ${benefit.annotationColor}`}>
                        {benefit.annotation}
                      </HandwrittenText>
                    )}
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">
                    {benefit.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                    {benefit.desc}
                  </p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
