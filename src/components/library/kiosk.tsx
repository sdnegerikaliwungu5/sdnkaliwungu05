'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, BookOpenCheck, BookUp, ClipboardPen, Lock, Maximize, Minimize, Search, X } from 'lucide-react'
import { apiGet, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { KioskLock } from '@/components/library/kiosk-lock'
import { ScanDialog, type ScanMode } from '@/components/library/scan-dialog'
import { VisitDialog } from '@/components/library/visit-form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface Book {
  id: number
  code: string
  title: string
  author: string
  category: string
  copies: number
  available: number
}

const CATEGORIES = ['all', 'Fiksi', 'Non-Fiksi', 'Pelajaran', 'Referensi', 'Ensiklopedia', 'Majalah']

const COVERS: Record<string, string> = {
  'Fiksi': 'bg-violet-100 text-violet-700',
  'Non-Fiksi': 'bg-blue-100 text-blue-700',
  'Pelajaran': 'bg-green-100 text-green-700',
  'Referensi': 'bg-amber-100 text-amber-700',
  'Ensiklopedia': 'bg-cyan-100 text-cyan-700',
  'Majalah': 'bg-rose-100 text-rose-700',
}

/** Layar untuk pengunjung: katalog, buku kunjungan, pinjam, dan kembali */
export function Kiosk() {
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [category, setCategory] = useState('all')
  const [scan, setScan] = useState<{ mode: ScanMode; hint?: string } | null>(null)
  const [visitOpen, setVisitOpen] = useState(false)
  const [picked, setPicked] = useState<Book | null>(null)
  const [exitOpen, setExitOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement)
    sync()
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const schoolQ = useQuery({ queryKey: ['school'], queryFn: () => apiGet<{ name?: string } | null>('/settings') })
  const booksQ = useQuery({
    queryKey: ['library-books', debouncedQ, category],
    queryFn: () => apiGet<{ data: Book[] }>(`/library/books${qs({ q: debouncedQ, category })}`),
  })
  const books = booksQ.data?.data ?? []

  const toggleFullscreen = () => {
    const task = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
    void task?.catch(() => {})
  }

  const actions = [
    { label: 'Buku Kunjungan', icon: ClipboardPen, cls: 'bg-teal-600 hover:bg-teal-700', run: () => setVisitOpen(true) },
    { label: 'Pinjam Buku', icon: BookUp, cls: 'bg-indigo-600 hover:bg-indigo-700', run: () => setScan({ mode: 'pinjam' }) },
    { label: 'Kembalikan Buku', icon: BookOpenCheck, cls: 'bg-orange-600 hover:bg-orange-700', run: () => setScan({ mode: 'kembali' }) },
  ]

  return (
    <div className="min-h-screen bg-background px-4 pb-10">
      <header className="mx-auto flex max-w-6xl items-center gap-2 py-3">
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">Perpustakaan {schoolQ.data?.name ?? ''}</p>
        <Button variant="outline" onClick={toggleFullscreen} className="h-11 gap-2 rounded-xl">
          {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          <span className="hidden sm:inline">{fullscreen ? 'Kecilkan' : 'Layar penuh'}</span>
        </Button>
        <Button variant="ghost" onClick={() => setExitOpen(true)} className="h-11 w-11 rounded-xl p-0 text-slate-400" aria-label="Keluar mode pengunjung">
          <Lock className="h-5 w-5" />
        </Button>
      </header>

      <main className="mx-auto max-w-6xl">
        <section className="mx-auto max-w-3xl py-6 text-center sm:py-10">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">Mau baca apa hari ini?</h1>
          <div className="relative mt-6">
            <Search className="pointer-events-none absolute left-6 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari judul atau pengarang…"
              aria-label="Cari buku"
              className="h-16 w-full rounded-full border border-border bg-card pl-16 pr-16 text-xl shadow-lg outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20"
            />
            {q && (
              <button onClick={() => setQ('')} aria-label="Hapus pencarian" className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-slate-500">
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {actions.map((a) => (
              <button key={a.label} onClick={a.run} className={cn('flex h-20 items-center justify-center gap-3 rounded-3xl text-lg font-bold text-white shadow-md transition active:scale-95 sm:h-28 sm:flex-col sm:gap-2', a.cls)}>
                <a.icon className="h-8 w-8" />
                {a.label}
              </button>
            ))}
          </div>
        </section>

        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={cn('h-11 shrink-0 rounded-full px-5 text-base font-medium', category === c ? 'bg-slate-900 text-white' : 'border border-border bg-card text-slate-600')}>
              {c === 'all' ? 'Semua' : c}
            </button>
          ))}
        </div>

        {booksQ.isLoading ? (
          <p className="py-10 text-center text-muted-foreground">Memuat katalog…</p>
        ) : booksQ.isError ? (
          <p className="py-10 text-center text-rose-600">Katalog gagal dimuat. Periksa koneksi internet.</p>
        ) : !books.length ? (
          <p className="py-10 text-center text-lg text-muted-foreground">Bukunya belum ketemu. Coba kata lain ya.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {books.map((b) => (
              <button key={b.id} onClick={() => setPicked(b)} className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                <span className={cn('flex h-28 flex-col items-center justify-center gap-1', COVERS[b.category] ?? 'bg-slate-100 text-slate-600')}>
                  <BookOpen className="h-10 w-10" />
                  <span className="text-xs font-semibold uppercase">{b.category}</span>
                </span>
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
        )}
      </main>

      <Dialog open={!!picked} onOpenChange={(v) => !v && setPicked(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-md rounded-3xl">
          {picked && (
            <>
              <DialogHeader className="text-left">
                <DialogTitle className="text-2xl">{picked.title}</DialogTitle>
              </DialogHeader>
              <p className="text-base text-slate-600">
                {picked.author} · {picked.category} · kode <span className="font-mono">{picked.code}</span>
              </p>
              <p className="text-base">
                {picked.available} dari {picked.copies} buku tersedia
              </p>
              <Button
                disabled={!picked.available}
                onClick={() => {
                  setScan({ mode: 'pinjam', hint: `Ambil buku "${picked.title}" dari rak, lalu scan label QR-nya.` })
                  setPicked(null)
                }}
                className="h-14 rounded-2xl bg-indigo-600 text-lg hover:bg-indigo-700"
              >
                Pinjam buku ini
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ScanDialog open={!!scan} onOpenChange={(v) => !v && setScan(null)} mode={scan?.mode} hint={scan?.hint} />
      <VisitDialog open={visitOpen} onOpenChange={setVisitOpen} />
      <KioskLock mode="keluar" open={exitOpen} onOpenChange={setExitOpen} />
    </div>
  )
}
