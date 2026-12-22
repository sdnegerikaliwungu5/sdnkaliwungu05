'use client'

import { useState } from 'react'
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
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuthUI } from '@/lib/auth-store'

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

/* ---------- gaya khusus halaman ---------- */

export const STYLES = `
.sekolah {
  --tinta: #1e3a8a;
  --merah: #c8283a;
  --papan: #1f3d32;
  --kapur: #f4f1e8;
  --pensil: #f7c948;
  --kertas: #fbfcff;
  background: var(--kertas);
}
.sekolah .judul { font-family: var(--font-baloo), var(--font-jakarta), sans-serif; letter-spacing: -0.01em; }
.sekolah .garis {
  background-image: repeating-linear-gradient(to bottom, transparent 0, transparent 31px, #e1e9f7 31px, #e1e9f7 32px);
}
.sekolah .margin-merah { position: relative; }
.sekolah .margin-merah::before {
  content: ''; position: absolute; top: 0; bottom: 0; width: 2px;
  left: max(0.5rem, calc(50% - 37rem)); background: rgba(200, 40, 58, 0.28);
}
.sekolah a:focus-visible, .sekolah button:focus-visible, .sekolah input:focus-visible, .sekolah textarea:focus-visible {
  outline: 3px solid var(--tinta); outline-offset: 2px;
}
.sekolah .stempel { animation: stempel 0.5s cubic-bezier(.2,.9,.3,1.2) both; }
.sekolah .titik { animation: denyut 1.8s ease-in-out infinite; }
@keyframes stempel { from { opacity: 0; transform: rotate(-8deg) scale(1.5); } to { opacity: .92; transform: rotate(-8deg) scale(1); } }
@keyframes denyut { 0%,100% { opacity: 1; } 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) {
  .sekolah .stempel, .sekolah .titik { animation: none; }
  .sekolah .stempel { opacity: .92; transform: rotate(-8deg); }
}
`

/* ---------- halaman ---------- */

export function SchoolHomepage() {
  const { openLogin } = useAuthUI()
  const q = useQuery({ queryKey: ['public-summary'], queryFn: fetchSummary, staleTime: 60_000 })
  const data = q.data
  const name = data?.school.name
  const place = [data?.school.district, data?.school.city, data?.school.province].filter(Boolean).join(', ')

  return (
    <div className="sekolah flex min-h-screen flex-col text-slate-800">
      <style>{STYLES}</style>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b-4 border-[var(--tinta)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="#beranda" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--merah)] text-white">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="judul truncate text-base font-bold text-[var(--tinta)] sm:text-lg">
              {name ?? 'Beranda sekolah'}
            </span>
          </a>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            {[
              ['Sekolah kami', '#sekolah-kami'],
              ['Pengumuman', '#pengumuman'],
              ['Pendaftaran', '#ppdb'],
              ['Kontak', '#kontak'],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="rounded-md px-3.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-[var(--tinta)]"
              >
                {label}
              </a>
            ))}
          </nav>
          <Button variant="outline" onClick={openLogin} className="h-10 shrink-0 rounded-lg border-[var(--tinta)] px-3.5 text-sm font-semibold text-[var(--tinta)] hover:bg-[var(--tinta)] hover:text-white">
            <Lock className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Masuk staf
          </Button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero: halaman buku tulis */}
        <section id="beranda" className="garis margin-merah overflow-hidden py-14 md:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 md:grid-cols-[1fr_auto]">
            <div className="max-w-2xl">
              {name ? (
                <h1 className="judul text-4xl font-extrabold leading-[1.08] text-[var(--tinta)] sm:text-5xl md:text-6xl">
                  {name}
                </h1>
              ) : (
                <div className="space-y-3" aria-hidden="true">
                  <div className="h-12 w-4/5 animate-pulse rounded bg-slate-200" />
                  <div className="h-12 w-3/5 animate-pulse rounded bg-slate-200" />
                </div>
              )}
              {place && (
                <p className="mt-5 flex items-center gap-1.5 text-base font-medium text-slate-600">
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--merah)]" aria-hidden="true" />
                  {place}
                </p>
              )}
              <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600 md:text-lg">
                Kabar terbaru sekolah, jumlah murid dan guru, serta pendaftaran murid baru dapat dilihat di halaman ini.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {data?.school.ppdbOpen && (
                  <Button asChild size="lg" className="h-12 rounded-lg bg-[var(--merah)] px-7 text-base font-bold text-white hover:bg-[#a81f2f]">
                    <a href="#ppdb">Isi formulir pendaftaran</a>
                  </Button>
                )}
                <Button asChild size="lg" variant="outline" className="h-12 rounded-lg border-2 border-[var(--tinta)] bg-white px-7 text-base font-bold text-[var(--tinta)] hover:bg-slate-50">
                  <a href="#pengumuman">Lihat pengumuman</a>
                </Button>
              </div>
            </div>

            {data?.school.ppdbOpen && (
              <div
                className="stempel mx-auto flex h-44 w-44 shrink-0 flex-col items-center justify-center rounded-full border-[6px] border-double border-[var(--merah)] text-center text-[var(--merah)] mix-blend-multiply md:h-52 md:w-52"
                role="img"
                aria-label={`PPDB dibuka${data.school.ppdbYear ? `, tahun ajaran ${data.school.ppdbYear}` : ''}`}
              >
                <span className="titik mb-1 h-2.5 w-2.5 rounded-full bg-[var(--merah)]" aria-hidden="true" />
                <span className="judul text-4xl font-extrabold leading-none md:text-5xl">PPDB</span>
                <span className="judul text-xl font-bold leading-tight md:text-2xl">dibuka</span>
                {data.school.ppdbYear && (
                  <span className="mt-1.5 text-xs font-semibold md:text-sm">T.A. {data.school.ppdbYear}</span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Papan tulis: ringkasan angka */}
        <section
          id="sekolah-kami"
          aria-label="Ringkasan data sekolah"
          className="border-y-[10px] border-[#9a6b3a] bg-[var(--papan)] py-12 text-[var(--kapur)] shadow-[inset_0_0_70px_rgba(0,0,0,0.4)] md:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <dl className="grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-0">
              {[
                { label: 'murid aktif', value: data?.stats.students },
                { label: 'guru dan tenaga pendidik', value: data?.stats.teachers },
                { label: 'rombongan belajar', value: data?.stats.classes },
              ].map((s, i) => (
                <div
                  key={s.label}
                  className={`flex items-baseline gap-4 sm:flex-col sm:items-start sm:gap-0 sm:px-8 ${
                    i > 0 ? 'sm:border-l-2 sm:border-dashed sm:border-[var(--kapur)]/30' : 'sm:pl-0'
                  }`}
                >
                  <dd className="font-hand text-6xl font-bold leading-none tabular-nums sm:text-7xl md:text-8xl">
                    {s.value === undefined ? '…' : nf(s.value)}
                  </dd>
                  <dt className="text-base font-medium text-[var(--kapur)]/80 sm:mt-2">{s.label}</dt>
                </div>
              ))}
            </dl>
            {data && data.stats.students > 0 && (
              <p className="font-hand mt-8 text-2xl text-[var(--kapur)]/90 md:text-3xl">
                {nf(data.stats.male)} murid laki-laki dan {nf(data.stats.female)} murid perempuan
              </p>
            )}
          </div>
        </section>

        {/* Pengumuman: halaman buku dengan kolom tanggal di margin */}
        <section id="pengumuman" className="garis margin-merah py-14 md:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="judul mb-8 text-3xl font-extrabold text-[var(--tinta)] md:text-4xl">Pengumuman</h2>
            {q.isError && (
              <p className="max-w-xl bg-white/80 py-2 text-slate-600">
                Pengumuman belum dapat dimuat. Muat ulang halaman ini beberapa saat lagi.
              </p>
            )}
            {data && data.announcements.length === 0 && (
              <p className="max-w-xl bg-white/80 py-2 text-slate-600">Belum ada pengumuman dari sekolah.</p>
            )}
            <ol className="max-w-3xl divide-y-2 divide-[var(--tinta)]/10 border-y-2 border-[var(--tinta)]/10 bg-white/85">
              {data?.announcements.map((a) => {
                const d = new Date(a.date)
                const penting = a.priority === 'penting'
                return (
                  <li key={a.id} className="flex gap-4 py-5 pr-3 sm:gap-6">
                    <div className="w-14 shrink-0 text-center sm:w-16">
                      <p className="judul text-3xl font-extrabold leading-none text-[var(--tinta)] sm:text-4xl">
                        {d.getDate()}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-600">
                        {d.toLocaleDateString('id-ID', { month: 'short' })}
                      </p>
                      <p className="text-xs text-slate-500">{d.getFullYear()}</p>
                    </div>
                    <div className={`min-w-0 flex-1 ${penting ? 'border-l-4 border-[var(--merah)] pl-4' : ''}`}>
                      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                        {a.pinned && (
                          <span className="inline-flex items-center gap-1 text-[var(--tinta)]">
                            <Pin className="h-4 w-4" aria-hidden="true" /> Disematkan
                          </span>
                        )}
                        {penting && <span className="text-[var(--merah)]">Penting</span>}
                        {a.priority === 'info' && <span className="text-[var(--tinta)]">Informasi</span>}
                      </div>
                      <h3 className="judul text-xl font-bold leading-snug text-slate-900">{a.title}</h3>
                      <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-slate-600">{a.content}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* PPDB */}
        <section id="ppdb" className="bg-white py-14 md:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="judul mb-8 text-3xl font-extrabold text-[var(--tinta)] md:text-4xl">
              Pendaftaran murid baru
            </h2>
            {!data ? (
              <p className="text-slate-500">Memuat informasi pendaftaran…</p>
            ) : data.school.ppdbOpen ? (
              <div className="grid gap-10 lg:grid-cols-[19rem_1fr] lg:gap-14">
                <aside className="lg:sticky lg:top-24 lg:self-start">
                  <h3 className="judul text-lg font-bold text-slate-900">Cara mendaftar</h3>
                  <ol className="mt-4 space-y-4 border-l-2 border-[var(--pensil)] pl-5">
                    {[
                      'Isi formulir di samping dengan data calon murid dan orang tua atau wali.',
                      'Catat nomor pendaftaran yang muncul setelah formulir terkirim.',
                      'Panitia menghubungi orang tua atau wali lewat nomor HP yang diisi.',
                      'Bawa berkas ke sekolah sesuai arahan panitia.',
                    ].map((t, i) => (
                      <li key={t} className="relative text-base leading-relaxed text-slate-700">
                        <span className="judul absolute -left-[2.05rem] top-0 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--pensil)] text-sm font-extrabold text-slate-900">
                          {i + 1}
                        </span>
                        {t}
                      </li>
                    ))}
                  </ol>
                  {data.school.ppdbAnnounce && (
                    <div className="mt-6 border-l-4 border-[var(--merah)] bg-slate-50 p-4">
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
              <div className="max-w-2xl border-l-4 border-slate-300 bg-slate-50 p-6 text-base leading-relaxed text-slate-600">
                Pendaftaran murid baru sedang ditutup. Pantau pengumuman di halaman ini atau hubungi sekolah untuk
                informasi gelombang berikutnya.
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Kontak */}
      <footer id="kontak" className="bg-[var(--tinta)] text-blue-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2">
          <div>
            <p className="judul text-2xl font-bold text-white">{name ?? 'Sekolah'}</p>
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
        <div className="border-t border-white/15 py-4 text-center text-sm text-blue-200">
          © {new Date().getFullYear()} {name ?? 'Sekolah'}. Sistem informasi sekolah Lahseko.
        </div>
      </footer>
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
      <div className="border-t-8 border-emerald-600 bg-emerald-50 p-7 shadow-sm sm:p-10" role="status">
        <CheckCircle2 className="h-12 w-12 text-emerald-700" aria-hidden="true" />
        <h3 className="judul mt-3 text-2xl font-extrabold text-slate-900">Pendaftaran terkirim</h3>
        <p className="mt-2 text-base text-slate-700">
          Data <strong>{done.fullName}</strong> sudah diterima sekolah. Catat nomor pendaftaran ini:
        </p>
        <p className="judul mt-3 inline-block border-2 border-dashed border-emerald-700 bg-white px-5 py-2 text-3xl font-extrabold tracking-wide text-[var(--tinta)]">
          {done.regNumber}
        </p>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Panitia akan menghubungi orang tua atau wali lewat nomor HP yang diisi. Status awal pendaftaran adalah
          menunggu verifikasi.
        </p>
        <Button variant="outline" className="mt-6 h-11 rounded-lg border-2 border-[var(--tinta)] font-bold text-[var(--tinta)]" onClick={() => setDone(null)}>
          Daftarkan anak lain
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="relative space-y-5 border-t-8 border-[var(--merah)] bg-white p-5 shadow-[0_2px_24px_rgba(30,58,138,0.12)] sm:p-8">
      <h3 className="judul text-xl font-bold text-slate-900">Data calon murid</h3>

      <Field label="Nama lengkap *" htmlFor="fullName">
        <Input id="fullName" required maxLength={100} autoComplete="off" value={f.fullName} onChange={set('fullName')} className="h-11 text-base" />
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
              className={`h-11 rounded-lg border-2 text-base font-semibold transition-colors ${
                f.gender === g
                  ? 'border-[var(--tinta)] bg-[var(--tinta)] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-[var(--tinta)]'
              }`}
            >
              {g === 'L' ? 'Laki-laki' : 'Perempuan'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tempat lahir" htmlFor="birthPlace">
          <Input id="birthPlace" maxLength={60} value={f.birthPlace} onChange={set('birthPlace')} className="h-11 text-base" />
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
            className="h-11 text-base"
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="NISN (jika sudah punya)" htmlFor="nisn">
          <Input id="nisn" inputMode="numeric" maxLength={10} value={f.nisn} onChange={set('nisn')} className="h-11 text-base" />
        </Field>
        <Field label="Asal TK atau PAUD" htmlFor="previousSchool">
          <Input id="previousSchool" maxLength={100} value={f.previousSchool} onChange={set('previousSchool')} className="h-11 text-base" />
        </Field>
      </div>

      <Field label="Alamat *" htmlFor="address">
        <Textarea id="address" required maxLength={300} rows={3} value={f.address} onChange={set('address')} className="text-base" />
      </Field>

      <h3 className="judul border-t-2 border-slate-100 pt-5 text-xl font-bold text-slate-900">Data orang tua atau wali</h3>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama orang tua atau wali *" htmlFor="parentName">
          <Input id="parentName" required maxLength={100} value={f.parentName} onChange={set('parentName')} className="h-11 text-base" />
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
            className="h-11 text-base"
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
        <p role="alert" className="border-l-4 border-[var(--merah)] bg-rose-50 px-4 py-3 text-base text-rose-800">
          {error}
        </p>
      )}

      <Button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-lg bg-[var(--merah)] text-base font-bold text-white hover:bg-[#a81f2f]"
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
