'use client'

import { motion, type Variants } from 'framer-motion'
import { Quote, Star } from 'lucide-react'
import { avatarColor, getInitials } from '@/lib/format'
import { DoodleUnderline, HandwrittenText } from '@/components/ui/doodles'

const testimonials = [
  {
    name: 'Bu Sari Rahayu',
    role: 'Guru Kelas 6, SDN 3 Bandung',
    quote:
      'Dulu mengisi absensi dan nilai butuh waktu lama. Sekarang dengan Lahseko, semua bisa selesai dalam hitungan menit. Sangat membantu pekerjaan saya sehari-hari.',
    rating: 5,
    annotation: 'Terima kasih Bu Sari! 💛',
    annotationColor: 'text-warm-deep',
  },
  {
    name: 'Pak Ahmad Fauzi',
    role: 'Wali Kelas 7, SMP Negeri 1 Surabaya',
    quote:
      'Awalnya ragu karena tidak terlalu pintar komputer. Ternyata Lahseko sangat mudah dipakai. Tidak perlu pelatihan khusus, langsung bisa.',
    rating: 5,
  },
  {
    name: 'Bu Dewi Kusuma',
    role: 'Tata Usaha, SMA Negeri 5 Yogyakarta',
    quote:
      'Laporan bulanan yang dulu butuh satu minggu untuk disusun, sekarang bisa selesai dalam sehari. Orang tua juga bisa memantau tabungan anak mereka langsung.',
    rating: 5,
  },
]

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: 'easeOut', delay: i * 0.12 },
  }),
}

export function TestimonialsSection() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-brand-50/40 to-white py-20 md:py-24">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="mx-auto max-w-2xl text-center"
        >
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Apa Kata Mereka?
          </h2>
          <div className="mx-auto mt-2 flex justify-center">
            <DoodleUnderline color="#617CD1" width="160px" />
          </div>
          <p className="mt-4 text-lg text-slate-500">
            Guru-guru di seluruh Indonesia sudah merasakan kemudahannya
          </p>
        </motion.div>

        {/* Testimonials Grid */}
        <div className="mx-auto mt-14 grid max-w-5xl grid-cols-1 gap-6 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <motion.figure
              key={t.name}
              custom={i}
              variants={cardVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: '-40px' }}
              className="group flex flex-col rounded-2xl border border-border/70 bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-600/10 md:p-8"
            >
              {/* Quote Icon */}
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 transition-colors group-hover:bg-brand-200/70">
                <Quote className="h-5 w-5 text-brand-600" />
              </div>

              {/* Star Rating */}
              <div className="mb-3 flex gap-0.5" aria-label={`Rating ${t.rating} dari 5`}>
                {Array.from({ length: t.rating }).map((_, si) => (
                  <Star key={si} className="h-4 w-4 fill-amber-400 text-amber-400" />
                ))}
              </div>

              {/* Quote Text */}
              <blockquote className="flex-1 text-sm leading-relaxed text-slate-600 md:text-base">
                &ldquo;{t.quote}&rdquo;
              </blockquote>

              {/* Handwritten annotation (one per section) */}
              {t.annotation && (
                <HandwrittenText className={`mt-4 -rotate-1 text-base font-semibold ${t.annotationColor}`}>
                  {t.annotation}
                </HandwrittenText>
              )}

              {/* Author */}
              <figcaption className="mt-4 flex items-center gap-3 border-t border-border/60 pt-5">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ring-2 ring-brand-50 ${avatarColor(t.name)}`}
                  aria-hidden="true"
                >
                  {getInitials(t.name)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  )
}
