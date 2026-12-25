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
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuthUI } from '@/lib/auth-store'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { DoodleUnderline } from '@/components/ui/doodles'
import { BackToTop } from '@/components/homepage/back-to-top'

/* ---------- tipe & pengambilan data ---------- */

interface PublicSummary {
  school: {
    name: string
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

const NAV = [
  ['Sekolah kami', '#sekolah-kami'],
  ['Pengumuman', '#pengumuman'],
  ['Pendaftaran', '#ppdb'],
  ['Kontak', '#kontak'],
]

const BTN = 'h-12 rounded-xl px-7 text-base font-semibold transition-all duration-200 hover:-translate-y-0.5'
const BTN_PRIMARY = `${BTN} bg-brand-600 text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700`
const CARD = 'rounded-2xl border border-border/70 bg-card shadow-sm'

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-600">{eyebrow}</p>
      <h2 className="text-balance text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">{title}</h2>
      <div className="mt-1 flex justify-center">
        <DoodleUnderline color="#617CD1" width="220px" />
      </div>
      <p className="mt-4 text-lg text-slate-500">{sub}</p>
    </div>
  )
}

/* ---------- halaman ---------- */

export function SchoolHomepage() {
  const { openLogin } = useAuthUI()
  const q = useQuery({ queryKey: ['public-summary'], queryFn: fetchSummary, staleTime: 60_000 })
  const data = q.data
  const name = data?.school.name
  const place = [data?.school.district, data?.school.city, data?.school.province].filter(Boolean).join(', ')
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="flex min-h-screen flex-col text-slate-800">
      <header
        className={`sticky top-0 z-50 border-b transition-all ${
          scrolled
            ? 'border-border/70 bg-white/90 shadow-sm shadow-brand-100/40 backdrop-blur-xl'
            : 'border-border/50 bg-white/85 backdrop-blur-lg'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <a href="#beranda" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-bold text-slate-900 sm:text-base">{name ?? 'Beranda sekolah'}</span>
          </a>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            {NAV.map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="relative px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-brand-700 after:absolute after:bottom-0 after:left-1/2 after:h-0.5 after:w-0 after:-translate-x-1/2 after:rounded-full after:bg-brand-500 after:transition-all hover:after:w-4"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" onClick={openLogin} className="h-11 rounded-xl bg-white px-3.5 font-semibold hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700">
              <Lock className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Masuk staf
            </Button>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl lg:hidden" aria-label="Buka menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 p-6">
                <SheetTitle>Menu</SheetTitle>
                {NAV.map(([label, href]) => (
                  <SheetClose asChild key={href}>
                    <a href={href} className="rounded-xl px-3 py-3 font-medium text-slate-700 hover:bg-brand-50">{label}</a>
                  </SheetClose>
                ))}
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section id="beranda" className="relative scroll-mt-20 overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-amber-50/30 py-16 md:py-28">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:radial-gradient(circle,#5163c4_1px,transparent_1px)] [background-size:28px_28px]" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-40 h-80 w-80 rounded-full bg-brand-100/60 blur-3xl" />
          <div className={`relative mx-auto grid max-w-7xl items-center gap-12 px-4 text-center sm:px-6 lg:px-8 ${data?.school.ppdbOpen ? 'lg:grid-cols-[1.3fr_1fr] lg:text-left' : ''}`}>
            <div>
              {place && (
                <p className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-100 px-4 py-1.5 text-sm font-medium text-brand-700">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {place}
                </p>
              )}
              {name ? (
                <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 md:text-5xl lg:text-[3.5rem]">
                  {name}
                </h1>
              ) : (
                <div className="h-24 animate-pulse rounded-2xl bg-slate-200" aria-hidden="true" />
              )}
              <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-slate-600 md:text-lg lg:mx-0">
                Kabar terbaru sekolah, jumlah murid dan guru, serta pendaftaran murid baru dapat dilihat di halaman ini.
              </p>
              <div className={`mt-8 flex flex-col justify-center gap-3 sm:flex-row ${data?.school.ppdbOpen ? 'lg:justify-start' : ''}`}>
                {data?.school.ppdbOpen && (
                  <Button asChild className={BTN_PRIMARY}>
                    <a href="#ppdb">Isi formulir pendaftaran</a>
                  </Button>
                )}
                <Button asChild variant="outline" className={`${BTN} bg-white hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700`}>
                  <a href="#pengumuman">Lihat pengumuman</a>
                </Button>
              </div>
            </div>

            {data?.school.ppdbOpen && (
              <div className="mx-auto w-full max-w-sm overflow-hidden rounded-3xl border border-border/70 bg-white text-center shadow-2xl shadow-brand-600/15">
                <div className="h-1.5 bg-gradient-to-r from-brand-700 via-brand-500 to-brand-400" />
                <div className="p-8">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-brand-100 text-brand-700 shadow-sm">
                    <GraduationCap className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-3xl font-extrabold text-slate-900">PPDB dibuka</p>
                  {data.school.ppdbYear && <p className="mt-1 font-semibold text-brand-700">T.A. {data.school.ppdbYear}</p>}
                  <p className="font-hand mt-4 -rotate-2 text-2xl text-warm-deep">Ayo daftar!</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="sekolah-kami" className="scroll-mt-20 bg-white py-16 md:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <SectionHead eyebrow="Sekolah kami" title="Sekolah dalam angka" sub="Ringkasan data sekolah saat ini." />
            <dl className="grid gap-4 sm:grid-cols-3">
              {[
                { label: 'murid aktif', value: data?.stats.students, Icon: Users, chip: 'bg-brand-100 text-brand-700' },
                { label: 'guru dan tenaga pendidik', value: data?.stats.teachers, Icon: UserRound, chip: 'bg-teal-100 text-teal-700' },
                { label: 'rombongan belajar', value: data?.stats.classes, Icon: School, chip: 'bg-amber-100 text-amber-700' },
              ].map(({ label, value, Icon, chip }) => (
                <div key={label} className={`${CARD} flex flex-col items-center p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-600/10`}>
                  <span className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl shadow-sm ${chip}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <dd className="text-4xl font-extrabold tabular-nums text-slate-900">{value === undefined ? '…' : nf(value)}</dd>
                  <dt className="mt-1 text-sm text-slate-500">{label}</dt>
                </div>
              ))}
            </dl>
            {data && data.stats.students > 0 && (
              <p className="mt-6 text-center text-slate-600">
                {nf(data.stats.male)} murid laki-laki dan {nf(data.stats.female)} murid perempuan
              </p>
            )}
          </div>
        </section>

        {/* Pengumuman: halaman buku dengan kolom tanggal di margin */}
        <section id="pengumuman" className="scroll-mt-20 bg-gradient-to-b from-white via-brand-50/60 to-white py-20 md:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <SectionHead eyebrow="Kabar sekolah" title="Pengumuman" sub="Informasi terbaru dari sekolah." />
            {q.isError && (
              <p className="max-w-xl bg-white/80 py-2 text-slate-600">
                Pengumuman belum dapat dimuat. Muat ulang halaman ini beberapa saat lagi.
              </p>
            )}
            {data && data.announcements.length === 0 && (
              <p className="max-w-xl bg-white/80 py-2 text-slate-600">Belum ada pengumuman dari sekolah.</p>
            )}
            <ol className="space-y-4">
              {data?.announcements.map((a) => {
                const d = new Date(a.date)
                const penting = a.priority === 'penting'
                return (
                  <li key={a.id} className={`${CARD} flex gap-4 p-5 sm:gap-6`}>
                    <div className="w-16 shrink-0 self-start rounded-xl bg-brand-50 py-2 text-center">
                      <p className="text-3xl font-extrabold leading-none text-brand-700 sm:text-4xl">
                        {d.getDate()}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-600">
                        {d.toLocaleDateString('id-ID', { month: 'short' })}
                      </p>
                      <p className="text-xs text-slate-500">{d.getFullYear()}</p>
                    </div>
                    <div className={`min-w-0 flex-1 ${penting ? 'border-l-4 border-rose-500 pl-4' : ''}`}>
                      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                        {a.pinned && (
                          <span className="inline-flex items-center gap-1 text-brand-700">
                            <Pin className="h-4 w-4" aria-hidden="true" /> Disematkan
                          </span>
                        )}
                        {penting && <span className="text-rose-600">Penting</span>}
                        {a.priority === 'info' && <span className="text-brand-700">Informasi</span>}
                      </div>
                      <h3 className="text-xl font-bold leading-snug text-slate-900">{a.title}</h3>
                      <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-slate-600">{a.content}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* PPDB */}
        <section id="ppdb" className="scroll-mt-20 bg-white py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHead eyebrow="PPDB" title="Pendaftaran murid baru" sub="Daftarkan calon murid secara online." />
            {!data ? (
              <p className="text-slate-500">Memuat informasi pendaftaran…</p>
            ) : data.school.ppdbOpen ? (
              <div className="grid gap-10 lg:grid-cols-[19rem_1fr] lg:gap-14">
                <aside className="lg:sticky lg:top-24 lg:self-start">
                  <h3 className="text-lg font-bold text-slate-900">Cara mendaftar</h3>
                  <ol className="mt-4 space-y-4 border-l-2 border-brand-200 pl-5">
                    {[
                      'Isi formulir di samping dengan data calon murid dan orang tua atau wali.',
                      'Catat nomor pendaftaran yang muncul setelah formulir terkirim.',
                      'Panitia menghubungi orang tua atau wali lewat nomor HP yang diisi.',
                      'Bawa berkas ke sekolah sesuai arahan panitia.',
                    ].map((t, i) => (
                      <li key={t} className="relative text-base leading-relaxed text-slate-700">
                        <span className="absolute -left-[2.05rem] top-0 flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                          {i + 1}
                        </span>
                        {t}
                      </li>
                    ))}
                  </ol>
                  {data.school.ppdbAnnounce && (
                    <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50 p-4">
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
              <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-slate-50 p-6 text-center text-base leading-relaxed text-slate-600">
                Pendaftaran murid baru sedang ditutup. Pantau pengumuman di halaman ini atau hubungi sekolah untuk
                informasi gelombang berikutnya.
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Kontak */}
      <footer id="kontak" className="mt-auto scroll-mt-20 border-t border-slate-800 bg-slate-900 text-slate-400">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2">
          <div>
            <p className="text-2xl font-bold text-white">{name ?? 'Sekolah'}</p>
            {data?.school.principal && (
              <p className="mt-2 flex items-center gap-2 text-base">
                <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" /> Kepala sekolah: {data.school.principal}
              </p>
            )}
          </div>
          <ul className="space-y-3 text-base">
            {data?.school.address && (
              <li className="flex gap-2.5">
                <MapPin className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" /> {data.school.address}
              </li>
            )}
            {data?.school.phone && (
              <li className="flex gap-2.5">
                <Phone className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" /> {data.school.phone}
              </li>
            )}
            {data?.school.email && (
              <li className="flex gap-2.5">
                <Mail className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" /> {data.school.email}
              </li>
            )}
          </ul>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-sm">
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
        <p className="mt-3 inline-block border-2 border-dashed border-emerald-700 bg-white px-5 py-2 text-3xl font-extrabold tracking-wide text-brand-700">
          {done.regNumber}
        </p>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Panitia akan menghubungi orang tua atau wali lewat nomor HP yang diisi. Status awal pendaftaran adalah
          menunggu verifikasi.
        </p>
        <Button variant="outline" className="mt-6 h-11 rounded-xl border-2 border-brand-600 font-bold text-brand-700" onClick={() => setDone(null)}>
          Daftarkan anak lain
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="relative space-y-5 rounded-3xl border border-border/70 bg-white p-5 shadow-xl shadow-brand-600/10 sm:p-8">
      <h3 className="text-xl font-bold text-slate-900">Data calon murid</h3>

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
              className={`h-11 rounded-xl border-2 text-base font-semibold transition-colors ${
                f.gender === g
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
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
        <Textarea id="address" required maxLength={300} rows={3} value={f.address} onChange={set('address')} className="text-base" />
      </Field>

      <h3 className="border-t-2 border-slate-100 pt-5 text-xl font-bold text-slate-900">Data orang tua atau wali</h3>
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
        <Textarea id="notes" maxLength={300} rows={2} value={f.notes} onChange={set('notes')} className="text-base" />
      </Field>

      {/* jebakan bot: disembunyikan dari manusia */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} />
        </label>
      </div>

      {error && (
        <p role="alert" className="border-l-4 border-rose-600 bg-rose-50 px-4 py-3 text-base text-rose-800">
          {error}
        </p>
      )}

      <Button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-xl bg-brand-600 text-base font-semibold text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700"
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
