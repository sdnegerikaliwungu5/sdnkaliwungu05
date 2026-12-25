'use client'

import { motion, type Variants } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { MODULES } from '@/lib/modules'
import {
  DoodleUnderline,
  HandwrittenText,
} from '@/components/ui/doodles'

/** Marketing homepage shows the 13 feature modules (dashboard is the app home) */
const featureModules = MODULES.filter((m) => m.key !== 'dashboard')

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
}

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: 'easeOut' },
  },
}

export function ModulesSection() {
  return (
    <section id="fitur" className="relative scroll-mt-20 bg-gradient-to-b from-white via-brand-50/50 to-white py-20 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-600">
            Fitur Lengkap
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Semua yang Sekolah Anda Butuhkan
          </h2>
          <div className="mx-auto mt-1 flex justify-center">
            <DoodleUnderline color="#617CD1" width="280px" />
          </div>
          <p className="mt-4 text-lg text-slate-500">
            Satu platform untuk mengelola semua kebutuhan sekolah
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          {featureModules.map((m) => {
            const Icon = m.icon
            return (
              <motion.div
                key={m.key}
                variants={cardVariants}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                className="group relative rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-all duration-300 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-600/10"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-300 group-hover:scale-110 ${m.chip}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  {m.key === 'attendance' && (
                    <HandwrittenText className="text-base font-bold leading-none text-warm-deep -rotate-2">
                      Populer!
                    </HandwrittenText>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-slate-900 transition-colors duration-200 group-hover:text-brand-700">
                  {m.name}
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
                  {m.desc}
                </p>
                {/* "Buka" reveal on hover */}
                <div className="mt-3 flex -translate-y-0.5 items-center gap-1 text-xs font-semibold text-brand-600 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                  <span>Buka</span>
                  <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5" />
                </div>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}
