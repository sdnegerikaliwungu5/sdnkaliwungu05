'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, BookOpen, BookOpenCheck, BookUp, ChevronLeft, ChevronRight, ClipboardPen, CloudOff, HardDriveDownload, Lock, Maximize, Minimize, Search, X } from 'lucide-react'
import { useDebounced } from '@/hooks/use-debounced'
import { activeLoans, withAvailability } from '@/lib/library/offline-logic'
import { useOffline } from '@/lib/library/offline-store'
import { prepareOfflineShell } from '@/lib/library/offline-shell'
import { BOOK_CATEGORIES } from '@/lib/library/categories'
import { coverUrl } from '@/lib/library/cover-url'
import { deviceSource } from '@/components/library/device-source'
import { SourceProvider } from '@/components/library/source'
import { SyncNotice } from '@/components/library/sync-notice'
import { DoodleHeart, DoodleSquiggle, DoodleStar, DoodleUnderline, FloatingDoodle } from '@/components/ui/doodles'
import { ReadingDoodle } from '@/components/library/reading-doodle'
import { KioskLock } from '@/components/library/kiosk-lock'
import { ScanDialog, type ScanMode } from '@/components/library/scan-dialog'
import { VisitDialog } from '@/components/library/visit-form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

type Book = ReturnType<typeof withAvailability>[number]

const PAGE_SIZE = 20

const CATEGORIES = ['all', ...BOOK_CATEGORIES]

const COVERS: Record<string, string> = {
  'Agama': 'bg-emerald-100 text-emerald-700',
  'Pelajaran': 'bg-blue-100 text-blue-700',
  'Pengetahuan Umum': 'bg-amber-100 text-amber-700',
  'Cerita Anak': 'bg-violet-100 text-violet-700',
  'Keterampilan dan Hiburan': 'bg-rose-100 text-rose-700',
}

/** Layar untuk pengunjung: katalog, buku kunjungan, pinjam, dan kembali */
export function Kiosk() {
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [category, setCategory] = useState('all')
  const [scan, setScan] = useState<{ mode: ScanMode; hint?: string } | null>(null)
  const [visitOpen, setVisitOpen] = useState(false)
  const [pickedId, setPickedId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [scrolledPast, setScrolledPast] = useState(false)
  const [shellReady, setShellReady] = useState(false)
  const actionsRef = useRef<HTMLDivElement>(null)
  const catalogRef = useRef<HTMLDivElement>(null)
  const [exitOpen, setExitOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement)
    sync()
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const { ready, snapshot, ops, online } = useOffline()

  useEffect(() => {
    void prepareOfflineShell().then(setShellReady)
  }, [])

  // tombol "ke atas" muncul setelah tombol kunjungan/pinjam/kembali terlewat
  useEffect(() => {
    const el = actionsRef.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const all = useMemo(() => (snapshot ? withAvailability(snapshot.books, activeLoans(snapshot, ops)) : []), [snapshot, ops])
  const books = useMemo(() => {
    const needle = debouncedQ.trim().toLowerCase()
    return all.filter(
      (b) =>
        (category === 'all' || b.category === category) &&
        (!needle || [b.title, b.author, b.code, b.isbn ?? ''].some((t) => t.toLowerCase().includes(needle)))
    )
  }, [all, category, debouncedQ])
  // hanya satu halaman yang digambar agar hemat memori
  const pages = Math.max(1, Math.ceil(books.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const shown = books.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const picked = all.find((b) => b.id === pickedId) ?? null

  function goTo(n: number) {
    setPage(n)
    catalogRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const toggleFullscreen = () => {
    const task = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
    void task?.catch(() => {})
  }

  const actions = [
    { label: 'Buku Kunjungan', icon: ClipboardPen, cls: 'bg-teal-600 shadow-teal-600/25 hover:bg-teal-700', run: () => setVisitOpen(true) },
    { label: 'Pinjam Buku', icon: BookUp, cls: 'bg-brand-600 shadow-brand-600/25 hover:bg-brand-700', run: () => setScan({ mode: 'pinjam' }) },
    { label: 'Kembalikan Buku', icon: BookOpenCheck, cls: 'bg-orange-500 shadow-orange-500/25 hover:bg-orange-600', run: () => setScan({ mode: 'kembali' }) },
  ]

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-brand-50/80 via-white to-amber-50/50 px-4 pb-16">
      {/* latar bergaya beranda: bulatan warna lembut, titik-titik, dan coretan melayang */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-40 top-10 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl" />
        <div className="absolute -right-40 top-72 h-96 w-96 rounded-full bg-amber-100/60 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: 'radial-gradient(circle, #5163c4 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
      </div>
      <FloatingDoodle className="left-[3%] top-[12%] hidden md:block">
        <DoodleStar color="#617CD1" size="34px" />
      </FloatingDoodle>
      <FloatingDoodle className="right-[4%] top-[9%] hidden md:block" delay={1}>
        <DoodleHeart color="#f43f5e" size="32px" />
      </FloatingDoodle>
      <FloatingDoodle className="left-[2%] top-[58%] hidden md:block" delay={2}>
        <DoodleSquiggle color="#f59e0b" />
      </FloatingDoodle>

      <header className="relative mx-auto flex max-w-6xl items-center gap-2 py-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <BookOpen className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="min-w-0 flex-1 truncate font-bold text-slate-900">Perpustakaan {snapshot?.schoolName ?? ''}</p>
        {!online ? (
          <span className="flex h-9 items-center gap-1.5 rounded-full bg-amber-100 px-3 text-sm font-semibold text-amber-800" role="status">
            <CloudOff className="h-4 w-4" /> Offline
          </span>
        ) : shellReady && snapshot ? (
          <span className="flex h-9 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-sm font-semibold text-emerald-700" role="status">
            <HardDriveDownload className="h-4 w-4" /> <span className="hidden sm:inline">Siap offline</span>
          </span>
        ) : null}
        <Button variant="outline" onClick={toggleFullscreen} className="h-11 gap-2 rounded-xl bg-white">
          {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          <span className="hidden sm:inline">{fullscreen ? 'Kecilkan' : 'Layar penuh'}</span>
        </Button>
        <Button variant="ghost" onClick={() => setExitOpen(true)} className="h-11 w-11 rounded-xl p-0 text-slate-400" aria-label="Keluar mode pengunjung">
          <Lock className="h-5 w-5" />
        </Button>
      </header>

      <main className="relative mx-auto max-w-6xl">
        <SyncNotice className="mt-2" />
        <section className="grid items-center gap-6 py-6 lg:grid-cols-[1.15fr_1fr] lg:py-8">
          <div className="text-center">
            <p className="font-hand text-2xl font-bold text-brand-600">halo, teman-teman!</p>
            <h1 className="text-balance text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">Mau baca apa hari ini?</h1>
            <div className="mt-1 flex justify-center">
              <DoodleUnderline color="#617CD1" width="260px" />
            </div>
            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-6 top-1/2 h-6 w-6 -translate-y-1/2 text-brand-500" />
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(1) }}
                placeholder="Cari judul atau pengarang…"
                aria-label="Cari buku"
                className="h-16 w-full rounded-full border-2 border-brand-200 bg-white pl-16 pr-16 text-xl shadow-lg shadow-brand-600/10 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/20"
              />
              {q && (
                <button onClick={() => { setQ(''); setPage(1) }} aria-label="Hapus pencarian" className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-slate-500">
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
          <div className="mx-auto w-full max-w-md lg:max-w-none">
            <ReadingDoodle />
          </div>
        </section>

        <div ref={actionsRef} className="mb-10 grid gap-3 sm:grid-cols-3 sm:gap-5">
          {actions.map((a) => (
            <button key={a.label} onClick={a.run} className={cn('flex h-20 items-center justify-center gap-3 rounded-3xl text-lg font-bold text-white shadow-lg transition hover:-translate-y-1 hover:rotate-1 active:scale-95 sm:h-28 sm:flex-col sm:gap-2', a.cls)}>
              <a.icon className="h-8 w-8" />
              {a.label}
            </button>
          ))}
        </div>

        <div ref={catalogRef} className="mb-6 scroll-mt-4 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Katalog Buku</h2>
          <div className="flex justify-center">
            <DoodleUnderline color="#f59e0b" width="160px" />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {CATEGORIES.map((c) => (
              <button key={c} aria-pressed={category === c} onClick={() => { setCategory(c); setPage(1) }} className={cn('h-11 rounded-full px-5 text-base font-medium transition', category === c ? 'bg-brand-600 text-white shadow-md' : 'border border-brand-200 bg-white text-slate-600 hover:bg-brand-50')}>
                {c === 'all' ? 'Semua' : c}
              </button>
            ))}
          </div>
        </div>

        {!snapshot ? (
          <p className="py-10 text-center text-muted-foreground">
            {!ready || online ? 'Memuat katalog…' : 'Data belum tersimpan di perangkat ini. Sambungkan internet sebentar.'}
          </p>
        ) : !books.length ? (
          <p className="font-hand py-10 text-center text-3xl text-slate-500">Bukunya belum ketemu. Coba kata lain ya!</p>
        ) : (
          <>
          <div className="flex flex-wrap justify-center gap-4">
            {shown.map((b) => (
              <button key={b.id} onClick={() => setPickedId(b.id)} aria-haspopup="dialog" className="flex w-[calc(50%-0.5rem)] flex-col overflow-hidden rounded-3xl border border-border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:-rotate-1 hover:border-brand-300 hover:shadow-lg sm:w-52">
                <Cover book={b} className="aspect-[3/4]" />
                <span className="flex flex-1 flex-col p-3">
                  <span className="line-clamp-2 font-bold text-slate-900">{b.title}</span>
                  <span className="truncate text-sm text-muted-foreground">{b.author}</span>
                  <span className={cn('mt-auto pt-2 text-sm font-semibold', b.available ? 'text-emerald-600' : 'text-rose-600')}>
                    {b.available ? `Tersedia ${b.available}` : 'Sedang dipinjam'}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Halaman katalog">
              <Button variant="outline" disabled={current === 1} onClick={() => goTo(current - 1)} className="h-12 gap-1 rounded-full bg-white px-5 text-base">
                <ChevronLeft className="h-5 w-5" /> Sebelumnya
              </Button>
              <span className="text-base font-semibold text-slate-700">{current} / {pages}</span>
              <Button variant="outline" disabled={current === pages} onClick={() => goTo(current + 1)} className="h-12 gap-1 rounded-full bg-white px-5 text-base">
                Berikutnya <ChevronRight className="h-5 w-5" />
              </Button>
            </nav>
          )}
          </>
        )}
      </main>

      <Dialog open={!!picked} onOpenChange={(v) => !v && setPickedId(null)}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-3xl">
          {picked && (
            <>
              <Cover book={picked} className={cn('mt-5 rounded-2xl', picked.coverVersion ? 'mx-auto aspect-[3/4] w-44' : 'h-36')} />
              <DialogHeader className="text-left">
                <DialogTitle className="text-2xl leading-tight">{picked.title}</DialogTitle>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-base">
                {[
                  ['Pengarang', picked.author],
                  ['Kategori', picked.category],
                  ['Kode buku', picked.code],
                  ['ISBN', picked.isbn],
                  ['Tersedia', `${picked.available} dari ${picked.copies} buku`],
                ].map(([label, value]) =>
                  value ? (
                    <Fragment key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-semibold text-slate-800">{value}</dd>
                    </Fragment>
                  ) : null
                )}
              </dl>
              <div className="rounded-2xl bg-brand-50 p-4">
                <p className="font-hand text-2xl font-bold text-brand-700">Tentang buku ini</p>
                <p className="whitespace-pre-line text-base leading-relaxed text-slate-700">{picked.description || 'Belum ada deskripsi untuk buku ini.'}</p>
              </div>
              <Button
                disabled={!picked.available}
                onClick={() => {
                  setScan({ mode: 'pinjam', hint: `Ambil buku "${picked.title}" dari rak, lalu scan label QR-nya.` })
                  setPickedId(null)
                }}
                className="h-14 shrink-0 rounded-2xl bg-brand-600 text-lg hover:bg-brand-700"
              >
                {picked.available ? 'Pinjam buku ini' : 'Sedang dipinjam semua'}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      {scrolledPast && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2 rounded-full bg-brand-600 px-5 text-base font-bold text-white shadow-xl hover:bg-brand-700"
        >
          <ArrowUp className="h-6 w-6" /> Ke atas
        </button>
      )}

      <SourceProvider value={deviceSource}>
        <ScanDialog open={!!scan} onOpenChange={(v) => !v && setScan(null)} mode={scan?.mode} hint={scan?.hint} />
        <VisitDialog open={visitOpen} onOpenChange={setVisitOpen} />
      </SourceProvider>
      <KioskLock mode="keluar" open={exitOpen} onOpenChange={setExitOpen} />
    </div>
  )
}

/** Gambar sampul bila ada, selain itu sampul bergambar coretan sesuai warna kategori */
function Cover({ book, className }: { book: Book; className?: string }) {
  const [broken, setBroken] = useState('')
  const src = book.coverVersion ? coverUrl(book.id, book.coverVersion) : ''
  if (src && src !== broken) {
    return (
      <span className={cn('block shrink-0 overflow-hidden bg-muted', className)}>
        <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} className="h-full w-full object-cover" />
      </span>
    )
  }
  return (
    <span className={cn('relative flex shrink-0 flex-col items-center justify-center gap-1 overflow-hidden text-center', COVERS[book.category] ?? 'bg-slate-100 text-slate-600', className)}>
      <span className="absolute inset-y-0 left-3 border-l-2 border-dashed border-current opacity-30" aria-hidden="true" />
      <DoodleStar className="absolute right-3 top-3" size="20px" />
      <BookOpen className="h-11 w-11" strokeWidth={1.5} aria-hidden="true" />
      <span className="px-5 text-xs font-bold uppercase tracking-wide">{book.category}</span>
      <DoodleSquiggle className="absolute bottom-1" />
    </span>
  )
}
