'use client'

import { useEffect, useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { GraduationCap, Users, BookOpen, MapPin } from 'lucide-react'
import { HandwrittenText } from '@/components/ui/doodles'

interface StatItem {
  value: number
  suffix: string
  label: string
  formatted: string
  icon: typeof GraduationCap
  iconBg: string
  iconText: string
}

const stats: StatItem[] = [
  { value: 500, suffix: '+', label: 'Sekolah', formatted: '500+', icon: GraduationCap, iconBg: 'bg-brand-100', iconText: 'text-brand-700' },
  { value: 10000, suffix: '+', label: 'Guru', formatted: '10.000+', icon: Users, iconBg: 'bg-emerald-100', iconText: 'text-emerald-600' },
  { value: 100000, suffix: '+', label: 'Siswa', formatted: '100.000+', icon: BookOpen, iconBg: 'bg-amber-100', iconText: 'text-amber-600' },
  { value: 38, suffix: '', label: 'Provinsi', formatted: '38', icon: MapPin, iconBg: 'bg-rose-100', iconText: 'text-rose-600' },
]

function AnimatedCounter({ target, suffix, inView }: { target: number; suffix: string; inView: boolean }) {
  const frameRef = useRef<number>(0)

  useEffect(() => {
    if (!inView) return

    const duration = 2000
    const startTime = Date.now()

    const tick = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(target * eased)
      const el = document.getElementById(`stat-${target}`)
      if (el) {
        el.textContent = current.toLocaleString('id-ID') + suffix
      }
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick)
      }
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
    }
  }, [inView, target, suffix])

  return <span id={`stat-${target}`}>0</span>
}

export function StatsSection() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })

  return (
    <section className="relative border-y border-border/60 bg-white py-16 md:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          ref={ref}
          className="grid grid-cols-2 gap-8 md:grid-cols-4 md:gap-0"
        >
          {stats.map((stat, i) => {
            const Icon = stat.icon
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: i * 0.1, ease: 'easeOut' }}
                className={`relative flex flex-col items-center px-4 py-2 text-center ${i < stats.length - 1 ? 'md:border-r md:border-border/60' : ''}`}
              >
                {/* Icon */}
                <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${stat.iconBg} ${stat.iconText}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums md:text-4xl">
                  <AnimatedCounter target={stat.value} suffix={stat.suffix} inView={inView} />
                </div>
                <p className="mt-1.5 text-sm font-semibold uppercase tracking-wider text-slate-400 md:text-xs">
                  {stat.label}
                </p>
              </motion.div>
            )
          })}
        </div>

        {/* Handwritten annotation */}
        <div className="mt-8 text-center">
          <HandwrittenText className="text-lg text-warm-deep -rotate-1">
            dan terus bertambah!
          </HandwrittenText>
        </div>
      </div>
    </section>
  )
}
