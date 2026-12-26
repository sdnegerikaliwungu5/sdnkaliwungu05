'use client'

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  X,
  BookOpen,
  BookUser,
  BookOpenCheck,
  AlarmClock,
  CheckCircle2,
  Layers,
  RotateCcw,
  QrCode,
  ScanLine,
  MonitorSmartphone,
  MoreVertical,
  ChartSpline,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiPut, apiDelete, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { avatarColor, formatDateID, formatDateIDShort, getInitials } from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { DataTransferMenu } from '@/components/shared/data-transfer'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { BorrowerPicker, type Borrower } from '@/components/library/borrower-picker'
import { StatsPanel } from '@/components/library/stats-panel'
import { KioskLock } from '@/components/library/kiosk-lock'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ScanDialog } from '@/components/library/scan-dialog'
import { CoverField } from '@/components/library/cover'
import { coverUrl } from '@/lib/library/cover-url'
import { SyncNotice } from '@/components/library/sync-notice'
import { BOOK_CATEGORIES, DEFAULT_CATEGORY } from '@/lib/library/categories'
import { LabelDialog, type LabelBook } from '@/components/library/label-dialog'

/* ---------------- types & api ---------------- */

interface Book {
  id: number
  code: string
  title: string
  author: string
  category: string
  isbn: string | null
  description: string | null
  copies: number
  coverVersion: number
  available: number
  activeLoans: number
  overdueCount: number
  status: 'Tersedia' | 'Sedang Dipinjam'
}

interface Loan {
  id: number
  bookTitle: string
  bookCode: string
  borrowerType: 'siswa' | 'umum'
  studentName: string
  studentNis: string
  className: string
  borrowDate: string
  dueDate: string
  returnDate: string | null
  status: 'dipinjam' | 'kembali'
  overdue: boolean
}

interface BooksResponse {
  data: Book[]
  total: number
}

interface LoansResponse {
  data: Loan[]
  total: number
}

/* ---------------- constants ---------------- */

const CATEGORY_STYLE: Record<string, string> = {
  'Agama': 'bg-emerald-50 text-emerald-700',
  'Pelajaran': 'bg-blue-50 text-blue-700',
  'Pengetahuan Umum': 'bg-amber-50 text-amber-700',
  'Cerita Anak': 'bg-violet-50 text-violet-700',
  'Keterampilan dan Hiburan': 'bg-rose-50 text-rose-700',
}

const EMPTY_FORM = {
  title: '',
  author: '',
  category: DEFAULT_CATEGORY,
  isbn: '',
  description: '',
  copies: '1',
}

type BookForm = typeof EMPTY_FORM

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function LibraryWorkspace() {
  const queryClient = useQueryClient()

  // tab & filters
  const [tab, setTab] = useState('books')
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [loanFilter, setLoanFilter] = useState('semua')
  const [loanSort, setLoanSort] = useState('terlama')
  const [kioskLock, setKioskLock] = useState(false)

  // QR
  const [scanOpen, setScanOpen] = useState(false)
  const [labelBooks, setLabelBooks] = useState<LabelBook[] | null>(null)

  // book form
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Book | null>(null)
  const [form, setForm] = useState<BookForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [cover, setCover] = useState<string | null | undefined>(undefined)

  // borrow dialog
  const [borrowFor, setBorrowFor] = useState<Book | null>(null)
  const [borrower, setBorrower] = useState<Borrower | null>(null)
  const [borrowDays, setBorrowDays] = useState('14')
  const [borrowing, setBorrowing] = useState(false)

  // loans
  const [returningId, setReturningId] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'book' | 'loan'; item: Book | Loan } | null>(null)
  const [deleting, setDeleting] = useState(false)

  /* ---- queries ---- */
  const booksQ = useQuery({
    queryKey: ['library-books', debouncedQ, categoryFilter],
    queryFn: () => apiGet<BooksResponse>(`/library/books${qs({ q: debouncedQ, category: categoryFilter })}`),
  })

  // 'terlambat' = pinjam aktif yang jatuh tempo (difilter di klien)
  const loanStatusParam =
    loanFilter === 'kembali' ? 'kembali' : loanFilter === 'semua' ? '' : 'dipinjam'
  const loansQ = useQuery({
    queryKey: ['library-loans', loanFilter],
    queryFn: () => apiGet<LoansResponse>(`/library/loans${qs({ status: loanStatusParam })}`),
  })

  const books = booksQ.data?.data ?? []
  const loans = useMemo(() => {
    let all = loansQ.data?.data ?? []
    if (loanFilter === 'terlambat') all = all.filter((l) => l.overdue && l.status === 'dipinjam')
    const dir = loanSort === 'terbaru' ? -1 : 1
    // terlambat selalu paling atas, lalu yang masih dipinjam, terakhir yang sudah kembali
    const rank = (l: Loan) => (l.status !== 'dipinjam' ? 2 : l.overdue ? 0 : 1)
    return [...all].sort((a, b) => rank(a) - rank(b) || dir * (a.borrowDate.localeCompare(b.borrowDate) || a.id - b.id))
  }, [loansQ.data, loanFilter, loanSort])

  const stats = useMemo(() => ({
    titles: booksQ.data?.total ?? 0,
    stock: books.reduce((a, b) => a + b.copies, 0),
    available: books.reduce((a, b) => a + b.available, 0),
    borrowed: books.reduce((a, b) => a + b.activeLoans, 0),
  }), [booksQ.data, books])

  /* ---- book form ---- */
  function openCreate() {
    setEditing(null)
    setCover(undefined)
    setForm(EMPTY_FORM)
    setFormOpen(true)
  }

  function openEdit(b: Book) {
    setEditing(b)
    setCover(undefined)
    setForm({
      title: b.title,
      author: b.author,
      category: b.category,
      isbn: b.isbn ?? '',
      description: b.description ?? '',
      copies: String(b.copies),
    })
    setFormOpen(true)
  }

  async function handleSave() {
    if (!form.title.trim() || !form.author.trim()) {
      toast.error('Judul dan pengarang wajib diisi')
      return
    }
    if (!form.copies || Number(form.copies) < 1) {
      toast.error('Jumlah eksemplar minimal 1')
      return
    }
    setSaving(true)
    try {
      const payload = { ...form, copies: Number(form.copies) }
      const saved = editing
        ? await apiPatch<{ id: number }>(`/library/books/${editing.id}`, payload)
        : await apiPost<{ id: number }>('/library/books', payload)
      toast.success(editing ? 'Data buku diperbarui' : 'Buku ditambahkan ke koleksi', { description: form.title })
      if (cover !== undefined) {
        // bukunya sudah tersimpan, jadi kegagalan sampul cukup diberi tahu (jangan sampai buku dobel)
        await apiPut(`/library/books/${saved.id}/cover`, { image: cover }).catch(() =>
          toast.error('Sampul gagal disimpan. Coba lagi lewat tombol edit.')
        )
      }
      setFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['library-books'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  /* ---- borrow ---- */
  function openBorrow(b: Book) {
    setBorrowFor(b)
    setBorrower(null)
    setBorrowDays('14')
  }

  async function handleBorrow() {
    if (!borrowFor) return
    if (!borrower) {
      toast.error('Pilih atau isi peminjam terlebih dahulu')
      return
    }
    setBorrowing(true)
    try {
      await apiPost('/library/loans', {
        bookId: borrowFor.id,
        studentId: borrower.studentId,
        borrowerName: borrower.borrowerName,
        days: Number(borrowDays),
      })
      const due = new Date()
      due.setDate(due.getDate() + Number(borrowDays))
      toast.success(`Buku dipinjamkan ke ${borrower.name}`, {
        description: `${borrowFor.title} — jatuh tempo ${formatDateID(due)}`,
      })
      setBorrowFor(null)
      queryClient.invalidateQueries({ queryKey: ['library-books'] })
      queryClient.invalidateQueries({ queryKey: ['library-loans'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal meminjamkan buku')
    } finally {
      setBorrowing(false)
    }
  }

  /* ---- return & delete ---- */
  async function handleReturn(loan: Loan) {
    setReturningId(loan.id)
    try {
      await apiPatch(`/library/loans/${loan.id}`, {})
      toast.success('Buku dikembalikan', {
        description: `${loan.bookTitle} oleh ${loan.studentName}`,
      })
      queryClient.invalidateQueries({ queryKey: ['library-loans'] })
      queryClient.invalidateQueries({ queryKey: ['library-books'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengembalikan buku')
    } finally {
      setReturningId(null)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      if (confirmDelete.kind === 'book') {
        await apiDelete(`/library/books/${confirmDelete.item.id}`)
        toast.success('Buku dihapus dari koleksi', { description: (confirmDelete.item as Book).title })
        queryClient.invalidateQueries({ queryKey: ['library-books'] })
        queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      } else {
        await apiDelete(`/library/loans/${confirmDelete.item.id}`)
        toast.success('Data peminjaman dihapus', {
          description: `${(confirmDelete.item as Loan).bookTitle} — ${(confirmDelete.item as Loan).studentName}`,
        })
        queryClient.invalidateQueries({ queryKey: ['library-loans'] })
        queryClient.invalidateQueries({ queryKey: ['library-books'] })
      }
      setConfirmDelete(null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  /* ---------------- render ---------------- */

  return (
    <div>
      <PageHeader moduleKey="library" subtitle="Kelola koleksi buku dan peminjaman siswa">
        <Button size="sm" onClick={() => setScanOpen(true)} className="h-9 gap-1.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700">
          <ScanLine className="h-4 w-4" />
          Scan QR
        </Button>
        <Button size="sm" variant="outline" disabled={!books.length} onClick={() => setLabelBooks(books)} className="h-9 gap-1.5 rounded-xl">
          <QrCode className="h-4 w-4" />
          Cetak Label QR
        </Button>
        <Button size="sm" variant="outline" onClick={() => setKioskLock(true)} className="h-9 gap-1.5 rounded-xl">
          <MonitorSmartphone className="h-4 w-4" />
          Mode Pengunjung
        </Button>
        <DataTransferMenu items={[{ entity: 'books', label: 'Buku' }, { entity: 'loans', label: 'Pinjaman' }]} />
        <Button
          size="sm"
          onClick={openCreate}
          className="h-9 gap-1.5 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 transition-all hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-xl hover:shadow-indigo-600/25"
        >
          <Plus className="h-4 w-4" />
          Tambah Buku
        </Button>
      </PageHeader>

      <SyncNotice />

      <Tabs value={tab} onValueChange={setTab}>
        <div className="mb-4">
          <TabsList className="h-11 w-full rounded-xl bg-muted/60 p-1 sm:w-fit">
            <TabsTrigger value="books" className="h-9 gap-1.5 rounded-lg px-4 text-sm data-[state=active]:bg-card data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm">
              <BookOpen className="h-4 w-4" />
              Koleksi Buku
            </TabsTrigger>
            <TabsTrigger value="loans" className="h-9 gap-1.5 rounded-lg px-4 text-sm data-[state=active]:bg-card data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm">
              <BookUser className="h-4 w-4" />
              Peminjaman
            </TabsTrigger>
            <TabsTrigger value="stats" className="h-9 gap-1.5 rounded-lg px-4 text-sm data-[state=active]:bg-card data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm">
              <ChartSpline className="h-4 w-4" />
              Kunjungan
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ============ TAB: KOLEKSI BUKU ============ */}
        <TabsContent value="books">
          <StatRow
            items={[
              { label: 'Total Judul', value: stats.titles, sub: 'judul buku', icon: BookOpen, chip: 'bg-indigo-100 text-indigo-700' },
              { label: 'Total Stok', value: stats.stock, sub: 'eksemplar', icon: Layers, chip: 'bg-violet-100 text-violet-700' },
              { label: 'Tersedia', value: stats.available, sub: 'siap dipinjam', icon: CheckCircle2, chip: 'bg-emerald-100 text-emerald-700' },
              { label: 'Sedang Dipinjam', value: stats.borrowed, sub: 'eksemplar', icon: BookUser, chip: 'bg-amber-100 text-amber-700' },
            ]}
          />

          {/* Filter bar */}
          <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari judul, pengarang, atau kode buku…"
                className="h-10 rounded-xl border-border bg-background pl-10"
              />
              {q && (
                <button
                  onClick={() => setQ('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-muted p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Bersihkan pencarian"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[190px]">
                <SelectValue placeholder="Semua Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {BOOK_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {booksQ.isError ? (
            <EmptyState
              icon={BookOpen}
              title="Gagal memuat koleksi buku"
              desc="Periksa koneksi Anda lalu coba lagi."
              action={
                <Button
                  onClick={() => booksQ.refetch()}
                  className="gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700"
                >
                  <RotateCcw className="h-4 w-4" /> Coba Lagi
                </Button>
              }
            />
          ) : booksQ.isLoading ? (
            <TableSkeleton rows={6} />
          ) : books.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={debouncedQ ? `Tidak ada buku yang cocok dengan "${debouncedQ}"` : 'Belum ada buku di koleksi'}
              desc={debouncedQ ? 'Coba kata kunci lain atau ubah filter kategori.' : 'Mulai dengan menambahkan buku pertama perpustakaan Anda.'}
              action={
                !debouncedQ ? (
                  <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700">
                    <Plus className="h-4 w-4" /> Tambah Buku
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left">
                      <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Buku</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kategori</th>
                      <th className="hidden px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 xl:table-cell">ISBN</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Stok</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {books.map((b, i) => (
                      <motion.tr
                        key={b.id}
                        variants={rowVariants}
                        initial="hidden"
                        animate="show"
                        transition={{ delay: i * 0.02 }}
                        className="transition-colors hover:bg-indigo-50/40"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-indigo-50 text-indigo-600">
                              {b.coverVersion ? (
                                <img src={coverUrl(b.id, b.coverVersion)} alt="" loading="lazy" className="h-full w-full object-cover" />
                              ) : (
                                <BookOpen className="h-4.5 w-4.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="max-w-[220px] truncate font-semibold text-slate-800">{b.title}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {b.author} · <span className="font-mono">{b.code}</span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', CATEGORY_STYLE[b.category] ?? 'bg-slate-100 text-slate-600')}>
                            {b.category}
                          </span>
                        </td>
                        <td className="hidden px-3 py-3 xl:table-cell">
                          <p className="font-mono text-xs text-muted-foreground">{b.isbn ?? '-'}</p>
                        </td>
                        <td className="px-3 py-3">
                          <span className={cn('font-semibold tabular-nums', b.available === 0 ? 'text-rose-600' : 'text-slate-700')}>
                            {b.available}
                          </span>
                          <span className="text-muted-foreground"> / {b.copies}</span>
                        </td>
                        <td className="px-3 py-3">
                          <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', b.status === 'Tersedia' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700')}>
                            {b.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openBorrow(b)}
                              disabled={b.available === 0}
                              title={b.available === 0 ? 'Stok tidak tersedia' : 'Pinjamkan buku'}
                              className="flex h-8 items-center gap-1 rounded-lg bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:pointer-events-none disabled:opacity-40"
                            >
                              <BookUser className="h-3.5 w-3.5" />
                              <span className="hidden lg:inline">Pinjamkan</span>
                            </button>
                            <button
                              onClick={() => setLabelBooks([b])}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                              title="Cetak label QR"
                              aria-label="Cetak label QR"
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEdit(b)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-2.5 md:hidden">
                {books.map((b, i) => (
                  <motion.div
                    key={b.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.03 }}
                    className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      {b.coverVersion ? (
                        <img src={coverUrl(b.id, b.coverVersion)} alt="" loading="lazy" className="h-16 w-12 shrink-0 rounded-lg object-cover" />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-800">{b.title}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {b.author} · <span className="font-mono">{b.code}</span>
                        </p>
                      </div>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', b.status === 'Tersedia' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700')}>
                        {b.status}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', CATEGORY_STYLE[b.category] ?? 'bg-slate-100 text-slate-600')}>
                        {b.category}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Stok {b.available}/{b.copies}
                      </span>
                      {b.isbn && <span className="truncate font-mono text-[10px] text-muted-foreground">{b.isbn}</span>}
                    </div>
                    <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3">
                      <Button
                        size="sm"
                        onClick={() => openBorrow(b)}
                        disabled={b.available === 0}
                        className="h-10 flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700"
                      >
                        <BookUser className="h-4 w-4" /> Pinjamkan
                      </Button>
                      <button
                        onClick={() => setLabelBooks([b])}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                        aria-label="Cetak label QR"
                      >
                        <QrCode className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => openEdit(b)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                        aria-label="Edit buku"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* ============ TAB: PEMINJAMAN ============ */}
        <TabsContent value="loans">
          {/* Filter bar */}
          <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
            <Select value={loanFilter} onValueChange={setLoanFilter}>
              <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[200px]">
                <SelectValue placeholder="Status peminjaman" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua</SelectItem>
                <SelectItem value="dipinjam">Dipinjam</SelectItem>
                <SelectItem value="terlambat">Terlambat</SelectItem>
                <SelectItem value="kembali">Dikembalikan</SelectItem>
              </SelectContent>
            </Select>
            <Select value={loanSort} onValueChange={setLoanSort}>
              <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[200px]" aria-label="Urutkan peminjaman">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="terlama">Peminjam terlama</SelectItem>
                <SelectItem value="terbaru">Peminjam terbaru</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground sm:ml-auto">
              {loans.length} data peminjaman
            </p>
          </div>

          {loansQ.isError ? (
            <EmptyState
              icon={BookUser}
              title="Gagal memuat data peminjaman"
              desc="Periksa koneksi Anda lalu coba lagi."
              action={
                <Button
                  onClick={() => loansQ.refetch()}
                  className="gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700"
                >
                  <RotateCcw className="h-4 w-4" /> Coba Lagi
                </Button>
              }
            />
          ) : loansQ.isLoading ? (
            <TableSkeleton rows={5} />
          ) : loans.length === 0 ? (
            <EmptyState
              icon={BookUser}
              title={loanFilter === 'terlambat' ? 'Tidak ada peminjaman terlambat' : 'Belum ada data peminjaman'}
              desc={loanFilter === 'terlambat' ? 'Semua buku kembali tepat waktu. Mantap!' : 'Pinjamkan buku dari tab Koleksi Buku untuk mulai mencatat.'}
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left">
                      <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Buku</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Peminjam</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Tgl Pinjam</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Jatuh Tempo</th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {loans.map((l, i) => (
                      <motion.tr
                        key={l.id}
                        variants={rowVariants}
                        initial="hidden"
                        animate="show"
                        transition={{ delay: i * 0.02 }}
                        className={cn(
                          'transition-colors hover:bg-indigo-50/40',
                          l.overdue && l.status === 'dipinjam' && 'bg-rose-100/70 text-rose-700 hover:bg-rose-100'
                        )}
                      >
                        <td className="px-5 py-3">
                          <p className={cn('max-w-[200px] truncate font-semibold', l.overdue ? 'text-rose-700' : 'text-slate-800')}>{l.bookTitle}</p>
                          <p className="font-mono text-xs text-muted-foreground">{l.bookCode}</p>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-3">
                            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', avatarColor(l.studentName))}>
                              {getInitials(l.studentName)}
                            </span>
                            <div className="min-w-0">
                              <p className={cn('max-w-[160px] truncate font-medium', l.overdue ? 'text-rose-700' : 'text-slate-800')}>{l.studentName}</p>
                              <p className="text-xs text-muted-foreground">{l.borrowerType === 'umum' ? 'Umum' : `Kelas ${l.className}`}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-slate-700">{formatDateIDShort(l.borrowDate)}</p>
                          {l.returnDate && <p className="text-xs text-muted-foreground">kembali {formatDateIDShort(l.returnDate)}</p>}
                        </td>
                        <td className="px-3 py-3">
                          <p className={cn(l.overdue && l.status === 'dipinjam' ? 'font-semibold text-rose-600' : 'text-slate-700')}>
                            {formatDateIDShort(l.dueDate)}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <LoanStatusBadge loan={l} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {l.status === 'dipinjam' && (
                              <button
                                onClick={() => handleReturn(l)}
                                disabled={returningId === l.id}
                                title="Tandai buku sudah kembali"
                                className="flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:pointer-events-none disabled:opacity-60"
                              >
                                {returningId === l.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <BookOpenCheck className="h-3.5 w-3.5" />
                                )}
                                <span className="hidden lg:inline">Kembalikan</span>
                              </button>
                            )}
                            <LoanMenu onDelete={() => setConfirmDelete({ kind: 'loan', item: l })} />
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-2.5 md:hidden">
                {loans.map((l, i) => (
                  <motion.div
                    key={l.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.03 }}
                    className={cn(
                      'rounded-2xl border bg-card p-4 shadow-sm',
                      l.overdue && l.status === 'dipinjam' ? 'border-rose-400 bg-rose-100/70' : 'border-border/70'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', avatarColor(l.studentName))}>
                        {getInitials(l.studentName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate font-semibold', l.overdue ? 'text-rose-700' : 'text-slate-800')}>{l.studentName}</p>
                        <p className="text-xs text-muted-foreground">{l.borrowerType === 'umum' ? 'Umum' : `Kelas ${l.className} · ${l.studentNis}`}</p>
                      </div>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-2.5 rounded-xl bg-muted/50 p-2.5">
                      <p className="truncate text-sm font-medium text-slate-800">{l.bookTitle}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{l.bookCode}</p>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                      <span>Pinjam {formatDateIDShort(l.borrowDate)}</span>
                      <span className={cn(l.overdue && l.status === 'dipinjam' && 'font-semibold text-rose-600')}>
                        Jatuh tempo {formatDateIDShort(l.dueDate)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3">
                      {l.status === 'dipinjam' ? (
                        <Button
                          size="sm"
                          onClick={() => handleReturn(l)}
                          disabled={returningId === l.id}
                          className="h-10 flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700"
                        >
                          {returningId === l.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <BookOpenCheck className="h-4 w-4" />
                          )}
                          Kembalikan
                        </Button>
                      ) : (
                        <p className="flex-1 text-xs text-muted-foreground">
                          Dikembalikan {l.returnDate ? formatDateIDShort(l.returnDate) : '-'}
                        </p>
                      )}
                      <LoanMenu onDelete={() => setConfirmDelete({ kind: 'loan', item: l })} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* ============ TAB: KUNJUNGAN & GRAFIK ============ */}
        <TabsContent value="stats">
          <StatsPanel />
        </TabsContent>
      </Tabs>

      <ScanDialog open={scanOpen} onOpenChange={setScanOpen} />
      <KioskLock mode="masuk" open={kioskLock} onOpenChange={setKioskLock} />
      <LabelDialog books={labelBooks} onClose={() => setLabelBooks(null)} />

      {/* Add/Edit book dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <BookOpen className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Data Buku' : 'Tambah Buku Baru'}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Sampul Buku" className="sm:col-span-2">
              <CoverField
                current={editing?.coverVersion ? coverUrl(editing.id, editing.coverVersion) : null}
                value={cover}
                onChange={setCover}
              />
            </Field>
            <Field label="Judul Buku *" className="sm:col-span-2">
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="cth. Laskar Pelangi"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Pengarang *">
              <Input
                value={form.author}
                onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                placeholder="cth. Andrea Hirata"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Kategori">
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BOOK_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="ISBN">
              <Input
                value={form.isbn}
                onChange={(e) => setForm((f) => ({ ...f, isbn: e.target.value }))}
                placeholder="cth. 978-979-3062-79-2"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Jumlah Eksemplar">
              <Input
                type="number"
                min={1}
                value={form.copies}
                onChange={(e) => setForm((f) => ({ ...f, copies: e.target.value }))}
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Deskripsi Buku" className="sm:col-span-2">
              <Textarea
                value={form.description}
                maxLength={1000}
                rows={4}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Ringkasan isi buku, tampil di mode pengunjung"
                className="rounded-xl"
              />
            </Field>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Kode buku dibuat otomatis oleh sistem (cth. <span className="font-mono">BK-013</span>).
            </p>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {editing && (
              <Button
                variant="ghost"
                onClick={() => {
                  setFormOpen(false)
                  setConfirmDelete({ kind: 'book', item: editing })
                }}
                className="h-10 gap-1.5 rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700 sm:mr-auto"
              >
                <Trash2 className="h-4 w-4" /> Hapus Buku
              </Button>
            )}
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving} className="h-10 gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Tambah Buku'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Borrow dialog */}
      <Dialog open={!!borrowFor} onOpenChange={(v) => !v && setBorrowFor(null)}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <BookUser className="h-4.5 w-4.5" />
              </span>
              Pinjamkan Buku
            </DialogTitle>
            {borrowFor && (
              <div className="mt-1 flex flex-wrap items-center gap-2 rounded-xl bg-indigo-50/70 p-3">
                <Badge className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-600">{borrowFor.code}</Badge>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{borrowFor.title}</p>
                  <p className="text-xs text-muted-foreground">{borrowFor.author}</p>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  {borrowFor.available} tersedia
                </span>
              </div>
            )}
          </DialogHeader>

          <div className="space-y-4">
            <BorrowerPicker value={borrower} onChange={setBorrower} />

            <Field label="Durasi Peminjaman">
              <Select value={borrowDays} onValueChange={setBorrowDays}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 hari</SelectItem>
                  <SelectItem value="14">14 hari</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setBorrowFor(null)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button
              onClick={handleBorrow}
              disabled={borrowing || !borrower}
              className="h-10 gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700"
            >
              {borrowing && <Loader2 className="h-4 w-4 animate-spin" />}
              Pinjamkan Buku
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title={confirmDelete?.kind === 'book' ? 'Hapus buku ini?' : 'Hapus data peminjaman?'}
        desc={confirmDeleteDesc(confirmDelete)}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}

/* ---------------- small local components ---------------- */

/** Aksi yang jarang dipakai disembunyikan di sini agar tidak salah pencet */
function LoanMenu({ onDelete }: { onDelete: () => void }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-muted hover:text-slate-700" aria-label="Aksi lainnya">
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="rounded-xl">
        <DropdownMenuItem onSelect={onDelete} variant="destructive">
          <Trash2 className="h-4 w-4" /> Hapus data
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function confirmDeleteDesc(confirm: { kind: 'book' | 'loan'; item: Book | Loan } | null): string {
  if (!confirm) return ''
  if (confirm.kind === 'book') {
    return `Buku "${(confirm.item as Book).title}" akan dihapus dari koleksi perpustakaan. Tindakan ini tidak dapat dibatalkan.`
  }
  const loan = confirm.item as Loan
  return `Data peminjaman "${loan.bookTitle}" oleh ${loan.studentName} akan dihapus permanen dari catatan.`
}

function LoanStatusBadge({ loan }: { loan: Loan }) {
  if (loan.status === 'kembali') {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
        Kembali
      </span>
    )
  }
  if (loan.overdue) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
        <AlarmClock className="h-3 w-3" /> Terlambat
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
      Dipinjam
    </span>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-xs font-medium text-slate-600">{label}</Label>
      {children}
    </div>
  )
}
