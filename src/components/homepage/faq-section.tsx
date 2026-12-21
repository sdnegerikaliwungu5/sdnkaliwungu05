'use client'

import { motion } from 'framer-motion'
import { HelpCircle } from 'lucide-react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { DoodleUnderline } from '@/components/ui/doodles'

const faqs = [
  {
    question: 'Apakah Lahseko gratis?',
    answer:
      'Ya, Lahseko bisa digunakan secara gratis untuk sekolah-sekolah dasar. Kami menyediakan paket gratis yang sudah mencakup fitur-fitur utama seperti data siswa, absensi, dan nilai. Untuk kebutuhan yang lebih lengkap, tersedia paket berlangganan dengan harga terjangkau.',
  },
  {
    question: 'Apakah saya harus pandai komputer untuk menggunakan Lahseko?',
    answer:
      'Tidak perlu. Lahseko dirancang agar mudah digunakan oleh siapa saja, termasuk guru yang tidak terlalu familiar dengan teknologi. Tampilannya sederhana dan setiap langkah sudah disesuaikan dengan cara kerja guru di sekolah.',
  },
  {
    question: 'Bagaimana keamanan data sekolah saya?',
    answer:
      'Keamanan data adalah prioritas kami. Data sekolah Anda disimpan secara terpisah dan hanya bisa diakses oleh pihak yang berwenang di sekolah Anda. Kami menggunakan enkripsi dan sistem keamanan berlapis untuk melindungi semua informasi.',
  },
  {
    question: 'Apakah Lahseko bisa digunakan di ponsel?',
    answer:
      'Ya. Lahseko bisa diakses dari ponsel, tablet, maupun komputer. Anda cukup membuka browser dan masuk ke akun Lahseko. Tidak perlu mengunduh aplikasi tambahan.',
  },
  {
    question: 'Bagaimana cara mulai menggunakan Lahseko?',
    answer:
      'Cukup daftarkan sekolah Anda di Lahseko, pilih modul yang dibutuhkan, dan langsung mulai menggunakannya. Proses pendaftaran cepat dan tidak ribet. Jika memerlukan bantuan, tim kami siap membantu.',
  },
  {
    question: 'Apakah data bisa dipindahkan dari sistem lama?',
    answer:
      'Ya, kami menyediakan fitur untuk mengimpor data dari sistem atau file lama Anda. Tim kami juga bisa membantu proses pemindahan data agar perpindahan ke Lahseko berjalan lancar.',
  },
]

export function FaqSection() {
  return (
    <section className="relative overflow-hidden bg-brand-50/30 py-20 md:py-24">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="mx-auto max-w-2xl text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-700">
            <HelpCircle className="h-3.5 w-3.5" />
            FAQ
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Pertanyaan yang Sering Ditanyakan
          </h2>
          <div className="mx-auto mt-2 flex justify-center">
            <DoodleUnderline color="#617CD1" width="200px" />
          </div>
          <p className="mt-4 text-lg text-slate-500">
            Belum menemukan jawaban?{' '}
            <a href="#" className="font-medium text-brand-600 underline-offset-4 hover:text-brand-700 hover:underline">
              Hubungi tim kami
            </a>
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
          className="mx-auto mt-14 max-w-3xl"
        >
          <div className="rounded-2xl border border-border/70 bg-white p-2 shadow-sm">
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, i) => (
                <AccordionItem
                  key={i}
                  value={`item-${i}`}
                  className="rounded-xl border-0 px-2 transition-colors data-[state=open]:bg-brand-50/60"
                >
                  <AccordionTrigger className="text-left text-base font-medium text-slate-900 hover:no-underline hover:text-brand-700 md:text-[0.95rem]">
                    <span className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      {faq.question}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pl-10 text-sm leading-relaxed text-slate-600 md:text-base">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
