'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  Pin,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  Lock,
  UserRound,
  Menu,
  Users,
  GraduationCap,
  School,
  CalendarDays,
  MessageCircle,
  Instagram,
  Youtube,
  Facebook,
  Music2,
  Globe,
  Link2,
  Target,
  Eye,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { DoodleUnderline, DoodleStar, FloatingDoodle } from '@/components/ui/doodles'
import { HeroDoodle } from '@/components/school-home/hero-doodle'
import { BackToTop } from '@/components/homepage/back-to-top'
import { useAuthUI } from '@/lib/auth-store'
import { contactHref, contactName, type ContactType, type SchoolContact } from '@/lib/school-profile'

const CONTACT_ICONS: Record<ContactType, typeof Globe> = {
  telepon: Phone,
  email: Mail,
  whatsapp: MessageCircle,
  instagram: Instagram,
  youtube: Youtube,
  facebook: Facebook,
  tiktok: Music2,
  website: Globe,
  lainnya: Link2,
}

/* ---------- tipe & pengambilan data ---------- */

interface PublicSummary {
  school: {
    name: string
    description: string
    contacts: SchoolContact[]
    vision: string | null
    mission: string[]
    address: string | null
    district: string | null
    city: string | null
    province: string | null
    phone: string | null
    email: string | null
    principal: string | null
    academicYear: string | null
    ppdbOpen: boolean
    ppdbYear: string
    ppdbAnnounce: string | null
  }
  stats: { students: number; male: number; female: number; teachers: number; classes: number }
  announcements: {
    id: number
    title: string
    content: string
    priority: string
    pinned: boolean
    date: string
  }[]
}

async function fetchSummary(): Promise<PublicSummary> {
  const res = await fetch('/api/public/summary')
  if (!res.ok) throw new Error('Gagal memuat data')
  return res.json()
}

const nf = (n: number) => n.toLocaleString('id-ID')

/* ---------- bagian bersama ---------- */

const NAV = [
  ['Sekolah kami', '#sekolah-kami'],
  ['Pengumuman', '#pengumuman'],
  ['Pendaftaran', '#ppdb'],
  ['Kontak', '#kontak'],
]

const PRIMARY_BUTTON =
  'h-12 rounded-xl bg-brand-600 px-8 text-base font-semibold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-600/30'

const OUTLINE_BUTTON =
  'rounded-xl border-border bg-white text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700'

const CARD = 'rounded-2xl border border-border/70 bg-card shadow-sm'

/** Muncul sekali saat masuk layar. */
function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, ease: 'easeOut', delay }}
    >
      {children}
    </motion.div>
  )
}

function SectionHead({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-600">{eyebrow}</p>
      <h2 className="text-balance text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">{title}</h2>
      <div className="mt-1 flex justify-center">
        <DoodleUnderline color="#617CD1" width="220px" />
      </div>
      <p className="mt-4 text-lg text-slate-500">{subtitle}</p>
    </div>
  )
}

function Header({ name, hasVision }: { name?: string; hasVision: boolean }) {
  const { openLogin } = useAuthUI()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const nav = hasVision ? [NAV[0], ['Visi & Misi', '#visi-misi'], ...NAV.slice(1)] : NAV

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b transition-all duration-300 ${
        scrolled
          ? 'border-border/70 bg-white/90 shadow-sm shadow-brand-100/40 backdrop-blur-xl'
          : 'border-border/50 bg-white/85 backdrop-blur-lg'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <a href="#beranda" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="line-clamp-3 text-xs font-bold leading-tight text-slate-900 sm:text-base">{name ?? 'Beranda sekolah'}</span>
        </a>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
          {nav.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="relative rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors after:absolute after:bottom-1 after:left-1/2 after:h-0.5 after:w-0 after:-translate-x-1/2 after:rounded-full after:bg-brand-500 after:transition-all after:duration-200 hover:text-brand-700 hover:after:w-4"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" onClick={openLogin} className={`h-11 px-3.5 text-sm font-semibold ${OUTLINE_BUTTON}`}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            Masuk staf
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl lg:hidden" aria-label="Buka menu navigasi">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 pt-8">
              <SheetHeader>
                <SheetTitle className="text-left text-base">{name ?? 'Beranda sekolah'}</SheetTitle>
                <SheetDescription className="sr-only">Menu navigasi beranda sekolah</SheetDescription>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4" aria-label="Navigasi seluler">
                {nav.map(([label, href]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-4 py-3 text-base font-medium text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
                  >
                    {label}
                  </a>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}

function VisionMission({ vision, mission }: { vision: string | null; mission: string[] }) {
  const tones = [
    'bg-brand-100 text-brand-700',
    'bg-amber-100 text-amber-700',
    'bg-teal-100 text-teal-700',
    'bg-rose-100 text-rose-700',
  ]
  return (
    <section id="visi-misi" className="scroll-mt-20 bg-gradient-to-b from-white to-amber-50/50 py-20 md:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <SectionHead eyebrow="Arah sekolah" title="Visi & Misi" subtitle="Cita-cita kami dan cara mewujudkannya." />
        {vision && (
          <Reveal>
            <figure className="relative overflow-hidden rounded-3xl bg-brand-600 px-6 py-10 text-center text-white shadow-xl shadow-brand-600/25 md:px-14 md:py-14">
              <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-white/10" aria-hidden="true" />
              <div className="pointer-events-none absolute -bottom-20 -left-12 h-48 w-48 rounded-full bg-white/10" aria-hidden="true" />
              <span className="relative mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <Eye className="h-6 w-6" aria-hidden="true" />
              </span>
              <figcaption className="relative text-sm font-semibold uppercase tracking-widest text-white/75">Visi</figcaption>
              <blockquote className="relative mt-3 whitespace-pre-line text-balance break-words text-2xl font-bold leading-snug md:text-3xl">
                {vision}
              </blockquote>
            </figure>
          </Reveal>
        )}
        {mission.length > 0 && (
          <>
            <h3 className="mt-12 flex items-center justify-center gap-2 text-xl font-bold text-slate-900">
              <Target className="h-5 w-5 text-brand-600" aria-hidden="true" /> Misi
            </h3>
            <ol className="mt-6 flex flex-wrap justify-center gap-4">
              {mission.map((m, i) => (
                <li key={i} className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)]">
                  <Reveal delay={(i % 3) * 0.1} className="h-full">
                    <div className={`${CARD} h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-brand-600/10`}>
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-base font-extrabold ${tones[i % tones.length]}`}>
                        {i + 1}
                      </span>
                      <p className="mt-4 break-words text-base leading-relaxed text-slate-600">{m}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  )
}

/* ---------- halaman ---------- */

export function SchoolHomepage() {
  const q = useQuery({ queryKey: ['public-summary'], queryFn: fetchSummary, staleTime: 60_000 })
  const data = q.data
  const name = data?.school.name
  const place = [data?.school.district, data?.school.city, data?.school.province].filter(Boolean).join(', ')
  const ppdbOpen = data?.school.ppdbOpen
  const vision = data?.school.vision
  const mission = data?.school.mission ?? []
  const hasVision = !!vision || mission.length > 0

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-800">
      <Header name={name} hasVision={hasVision} />

      <main className="flex-1">
        {/* Hero */}
        <section
          id="beranda"
          className="relative scroll-mt-20 overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-amber-50/30 pb-16 pt-16 md:pb-24 md:pt-28"
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -left-40 top-10 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl" />
            <div className="absolute -right-40 top-32 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl" />
            <div className="absolute -top-20 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-amber-100/50 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.035]"
              style={{ backgroundImage: 'radial-gradient(circle, #5163c4 1px, transparent 1px)', backgroundSize: '28px 28px' }}
            />
          </div>
          <FloatingDoodle className="left-[5%] top-[10%] hidden sm:block">
            <DoodleStar color="#617CD1" size="28px" />
          </FloatingDoodle>

          <div
            className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:px-8"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="text-center lg:text-left"
            >
              {place && (
                <p className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-100 px-4 py-1.5 text-sm font-medium text-brand-700 shadow-sm">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {place}
                </p>
              )}
              {name ? (
                <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 md:text-5xl lg:text-[3.5rem]">
                  {name}
                </h1>
              ) : (
                <div className="space-y-3" aria-hidden="true">
                  <div className="mx-auto h-12 w-4/5 animate-pulse rounded-xl bg-slate-200" />
                  <div className="mx-auto h-12 w-3/5 animate-pulse rounded-xl bg-slate-200" />
                </div>
              )}
              <div className="mt-2 flex justify-center lg:justify-start">
                <DoodleUnderline color="#617CD1" width="240px" />
              </div>
              <p className="mx-auto mt-6 max-w-xl text-balance text-lg leading-relaxed text-slate-600 lg:mx-0 lg:text-xl">
                {data?.school.description}
              </p>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
                {ppdbOpen && (
                  <Button asChild size="lg" className={PRIMARY_BUTTON}>
                    <a href="#ppdb">Isi formulir pendaftaran</a>
                  </Button>
                )}
                <Button asChild size="lg" variant="outline" className={`h-12 px-8 text-base font-medium ${OUTLINE_BUTTON}`}>
                  <a href="#pengumuman">Lihat pengumuman</a>
                </Button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut', delay: 0.2 }}
            >
              <HeroDoodle ppdbOpen={!!ppdbOpen} ppdbYear={data?.school.ppdbYear} />
            </motion.div>
          </div>
        </section>

        {/* Ringkasan angka */}
        <section id="sekolah-kami" aria-label="Ringkasan data sekolah" className="scroll-mt-20 border-y border-border/60 bg-white py-16 md:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <SectionHead eyebrow="Sekolah kami" title="Sekolah dalam angka" subtitle="Ringkasan data murid, guru, dan kelas." />
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
              {[
                { label: 'murid aktif', value: data?.stats.students, icon: Users, chip: 'bg-brand-100 text-brand-700' },
                { label: 'guru dan tenaga pendidik', value: data?.stats.teachers, icon: GraduationCap, chip: 'bg-teal-100 text-teal-700' },
                { label: 'rombongan belajar', value: data?.stats.classes, icon: School, chip: 'bg-amber-100 text-amber-700' },
              ].map((s, i) => (
                <Reveal key={s.label} delay={i * 0.1}>
                  <div className={`${CARD} flex h-full flex-col items-center p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-600/10`}>
                    <span className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl shadow-sm ${s.chip}`}>
                      <s.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <dd className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-900 md:text-4xl">
                      {s.value === undefined ? '…' : nf(s.value)}
                    </dd>
                    <dt className="mt-1.5 text-sm font-medium text-slate-500">{s.label}</dt>
                  </div>
                </Reveal>
              ))}
            </dl>
            {data && data.stats.students > 0 && (
              <p className="mt-8 text-center text-base text-slate-600">
                {nf(data.stats.male)} murid laki-laki dan {nf(data.stats.female)} murid perempuan
              </p>
            )}
          </div>
        </section>

        {hasVision && <VisionMission vision={vision ?? null} mission={mission} />}

        {/* Pengumuman */}
        <section id="pengumuman" className="scroll-mt-20 bg-gradient-to-b from-white via-brand-50/50 to-white py-20 md:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <SectionHead eyebrow="Kabar sekolah" title="Pengumuman" subtitle="Informasi terbaru dari sekolah." />
            {q.isError && (
              <p className={`${CARD} p-6 text-center text-slate-600`}>
                Pengumuman belum dapat dimuat. Muat ulang halaman ini beberapa saat lagi.
              </p>
            )}
            {data && data.announcements.length === 0 && (
              <p className={`${CARD} p-6 text-center text-slate-600`}>Belum ada pengumuman dari sekolah.</p>
            )}
            <ol className="space-y-4">
              {data?.announcements.map((a) => {
                const d = new Date(a.date)
                const penting = a.priority === 'penting'
                return (
                  <li key={a.id}>
                    <Reveal>
                      <article
                        className={`${CARD} flex gap-4 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-600/10 sm:gap-5 sm:p-6`}
                      >
                        <div
                          className={`flex h-fit w-16 shrink-0 flex-col items-center rounded-xl py-2.5 shadow-sm ${
                            penting ? 'bg-rose-100 text-rose-700' : 'bg-brand-100 text-brand-700'
                          }`}
                        >
                          <p className="text-2xl font-extrabold leading-none tabular-nums">{d.getDate()}</p>
                          <p className="mt-1 text-xs font-semibold">{d.toLocaleDateString('id-ID', { month: 'short' })}</p>
                          <p className="text-[11px]">{d.getFullYear()}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold empty:hidden">
                            {a.pinned && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-700">
                                <Pin className="h-3 w-3" aria-hidden="true" /> Disematkan
                              </span>
                            )}
                            {penting && <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-700">Penting</span>}
                            {a.priority === 'info' && (
                              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-700">Informasi</span>
                            )}
                          </div>
                          <h3 className="text-lg font-bold leading-snug text-slate-900">{a.title}</h3>
                          <p className="mt-2 whitespace-pre-line break-words text-base leading-relaxed text-slate-600">{a.content}</p>
                        </div>
                      </article>
                    </Reveal>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* PPDB */}
        <section id="ppdb" className="scroll-mt-20 bg-white py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="PPDB online" title="Pendaftaran murid baru" subtitle="Daftarkan calon murid langsung dari halaman ini." />
            {!data ? (
              <p className="text-center text-slate-500">Memuat informasi pendaftaran…</p>
            ) : data.school.ppdbOpen ? (
              <div className="grid gap-8 lg:grid-cols-[20rem_1fr] lg:gap-10">
                <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
                  <div className={`${CARD} p-5`}>
                    <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                      <CalendarDays className="h-5 w-5 text-brand-600" aria-hidden="true" />
                      Cara mendaftar
                    </h3>
                    <ol className="mt-4 space-y-4">
                      {[
                        'Isi formulir di samping dengan data calon murid dan orang tua atau wali.',
                        'Catat nomor pendaftaran yang muncul setelah formulir terkirim.',
                        'Panitia menghubungi orang tua atau wali lewat nomor HP yang diisi.',
                        'Bawa berkas ke sekolah sesuai arahan panitia.',
                      ].map((t, i) => (
                        <li key={t} className="flex gap-3 text-sm leading-relaxed text-slate-600">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          {t}
                        </li>
                      ))}
                    </ol>
                  </div>
                  {data.school.ppdbAnnounce && (
                    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
                      <p className="text-sm font-bold text-slate-900">Informasi dari sekolah</p>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                        {data.school.ppdbAnnounce}
                      </p>
                    </div>
                  )}
                </aside>
                <PpdbForm />
              </div>
            ) : (
              <div className={`${CARD} mx-auto max-w-2xl p-6 text-center text-base leading-relaxed text-slate-600`}>
                Pendaftaran murid baru sedang ditutup. Pantau pengumuman di halaman ini atau hubungi sekolah untuk
                informasi gelombang berikutnya.
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Kontak */}
      <footer id="kontak" className="mt-auto scroll-mt-20 border-t border-slate-800 bg-slate-900 text-slate-400">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 lg:px-8">
          <div>
            <p className="flex items-center gap-2.5 text-lg font-bold text-white">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              {name ?? 'Sekolah'}
            </p>
            {data?.school.principal && (
              <p className="mt-4 flex items-center gap-2 text-sm">
                <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" /> Kepala sekolah: {data.school.principal}
              </p>
            )}
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold text-white">Kontak</h2>
            <ul className="space-y-3 text-sm">
              {data?.school.address && (
                <li className="flex gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {data.school.address}
                </li>
              )}
              {data?.school.phone && (
                <li className="flex gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {data.school.phone}
                </li>
              )}
              {data?.school.email && (
                <li className="flex gap-2.5 break-all">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {data.school.email}
                </li>
              )}
              {data?.school.contacts.map((c, i) => {
                const Icon = CONTACT_ICONS[c.type]
                const href = contactHref(c)
                const text = `${contactName(c)}: ${c.value.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}`
                return (
                  <li key={i} className="flex gap-2.5 break-all">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-white hover:underline">
                        {text}
                      </a>
                    ) : (
                      text
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 px-4 py-6 text-center text-sm text-slate-500">
          © {new Date().getFullYear()} {name ?? 'Sekolah'}. Sistem informasi sekolah Lahseko.
        </div>
      </footer>

      <BackToTop />
    </div>
  )
}

/* ---------- formulir PPDB ---------- */

const EMPTY = {
  fullName: '',
  gender: '' as '' | 'L' | 'P',
  birthPlace: '',
  birthDate: '',
  nisn: '',
  previousSchool: '',
  address: '',
  parentName: '',
  parentPhone: '',
  notes: '',
  website: '', // kolom jebakan bot — harus tetap kosong
}

function PpdbForm() {
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ regNumber: string; fullName: string } | null>(null)

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (!f.gender) return setError('Pilih jenis kelamin calon murid.')
    setBusy(true)
    try {
      const res = await fetch('/api/public/ppdb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'Pendaftaran belum terkirim. Periksa isian lalu coba lagi.')
      setDone({ regNumber: body.regNumber, fullName: body.fullName })
      setF(EMPTY)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran belum terkirim. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-7 shadow-sm sm:p-10" role="status">
        <CheckCircle2 className="h-12 w-12 text-emerald-700" aria-hidden="true" />
        <h3 className="mt-3 text-2xl font-extrabold text-slate-900">Pendaftaran terkirim</h3>
        <p className="mt-2 text-base text-slate-700">
          Data <strong>{done.fullName}</strong> sudah diterima sekolah. Catat nomor pendaftaran ini:
        </p>
        <p className="mt-3 inline-block rounded-xl border-2 border-dashed border-emerald-600 bg-white px-5 py-2 text-3xl font-extrabold tracking-wide text-brand-700">
          {done.regNumber}
        </p>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Panitia akan menghubungi orang tua atau wali lewat nomor HP yang diisi. Status awal pendaftaran adalah
          menunggu verifikasi.
        </p>
        <Button variant="outline" className={`mt-6 flex h-11 font-semibold ${OUTLINE_BUTTON}`} onClick={() => setDone(null)}>
          Daftarkan anak lain
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className={`${CARD} relative space-y-5 p-5 sm:p-8`}>
      <h3 className="text-lg font-bold text-slate-900">Data calon murid</h3>

      <Field label="Nama lengkap *" htmlFor="fullName">
        <Input id="fullName" required maxLength={100} autoComplete="off" value={f.fullName} onChange={set('fullName')} className="h-11 rounded-xl text-base" />
      </Field>

      <div>
        <Label className="mb-2 block text-sm font-semibold">Jenis kelamin *</Label>
        <div className="grid grid-cols-2 gap-3">
          {(['L', 'P'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setF((p) => ({ ...p, gender: g }))}
              aria-pressed={f.gender === g}
              className={`h-11 rounded-xl border text-base font-semibold transition-colors ${
                f.gender === g
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-input bg-white text-slate-700 hover:border-brand-200 hover:bg-brand-50'
              }`}
            >
              {g === 'L' ? 'Laki-laki' : 'Perempuan'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tempat lahir" htmlFor="birthPlace">
          <Input id="birthPlace" maxLength={60} value={f.birthPlace} onChange={set('birthPlace')} className="h-11 rounded-xl text-base" />
        </Field>
        <Field label="Tanggal lahir *" htmlFor="birthDate">
          <Input
            id="birthDate"
            type="date"
            required
            min="2005-01-01"
            max={new Date().toISOString().slice(0, 10)}
            value={f.birthDate}
            onChange={set('birthDate')}
            className="h-11 rounded-xl text-base"
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="NISN (jika sudah punya)" htmlFor="nisn">
          <Input id="nisn" inputMode="numeric" maxLength={10} value={f.nisn} onChange={set('nisn')} className="h-11 rounded-xl text-base" />
        </Field>
        <Field label="Asal TK atau PAUD" htmlFor="previousSchool">
          <Input id="previousSchool" maxLength={100} value={f.previousSchool} onChange={set('previousSchool')} className="h-11 rounded-xl text-base" />
        </Field>
      </div>

      <Field label="Alamat *" htmlFor="address">
        <Textarea id="address" required maxLength={300} rows={3} value={f.address} onChange={set('address')} className="rounded-xl text-base" />
      </Field>

      <h3 className="border-t border-border/60 pt-5 text-lg font-bold text-slate-900">Data orang tua atau wali</h3>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama orang tua atau wali *" htmlFor="parentName">
          <Input id="parentName" required maxLength={100} value={f.parentName} onChange={set('parentName')} className="h-11 rounded-xl text-base" />
        </Field>
        <Field label="Nomor HP atau WhatsApp *" htmlFor="parentPhone">
          <Input
            id="parentPhone"
            type="tel"
            inputMode="tel"
            required
            maxLength={20}
            placeholder="08xxxxxxxxxx"
            value={f.parentPhone}
            onChange={set('parentPhone')}
            className="h-11 rounded-xl text-base"
          />
        </Field>
      </div>

      <Field label="Catatan untuk panitia" htmlFor="notes">
        <Textarea id="notes" maxLength={300} rows={2} value={f.notes} onChange={set('notes')} className="rounded-xl text-base" />
      </Field>

      {/* jebakan bot: disembunyikan dari manusia */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-base text-rose-800">
          {error}
        </p>
      )}

      <Button
        type="submit"
        disabled={busy}
        className={`w-full ${PRIMARY_BUTTON}`}
      >
        {busy ? 'Mengirim…' : 'Kirim pendaftaran'}
      </Button>
      <p className="text-center text-sm text-slate-500">
        Data hanya dipakai untuk penerimaan murid baru di sekolah ini.
      </p>
    </form>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </Label>
      {children}
    </div>
  )
}
