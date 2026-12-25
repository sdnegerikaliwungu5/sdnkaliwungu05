'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import Image from 'next/image'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  X,
  Mail,
  Eye,
  Printer,
  FileText,
  BadgeCheck,
  FileSignature,
  RotateCcw,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { formatDateIDLong, formatDateIDShort, toISODate } from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { DataTransfer } from '@/components/shared/data-transfer'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { HandwrittenText } from '@/components/ui/doodles'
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
import { NumberFormatButton } from '@/components/letters/number-format-dialog'
import { LetterNumberField } from '@/components/letters/number-field'

/* ---------------- types & api ---------------- */

type LetterType = 'keterangan' | 'izin' | 'pemberitahuan' | 'undangan' | 'rekomendasi'
type LetterStatus = 'draft' | 'siap_cetak' | 'sudah_tandatangan'

interface Letter {
  id: number
  number: string
  sequence: number | null
  numberTemplate: string | null
  title: string
  type: LetterType
  recipient: string
  content: string
  status: LetterStatus
  date: string
}

interface LettersResponse {
  data: Letter[]
  total: number
  years: string[]
}

interface SchoolSettings {
  name: string
  address: string
  district: string
  city: string
  phone: string
  email: string
  principal: string
  // kop surat yang dapat disesuaikan (Pengaturan → Kop Surat)
  kopLine1?: string | null
  kopLine2?: string | null
  kopLine3?: string | null
  kopAddress?: string | null
  kopContact?: string | null
  kopLogo?: string | null
}

/* ---------------- constants ---------------- */

const TYPE_LABEL: Record<LetterType, string> = {
  keterangan: 'Surat Keterangan',
  izin: 'Surat Izin',
  pemberitahuan: 'Surat Pemberitahuan',
  undangan: 'Surat Undangan',
  rekomendasi: 'Surat Rekomendasi',
}

const TYPE_KEYS = Object.keys(TYPE_LABEL) as LetterType[]

const STATUS_LABEL: Record<LetterStatus, string> = {
  draft: 'Draft',
  siap_cetak: 'Siap Cetak',
  sudah_tandatangan: 'Sudah Ditandatangani',
}

const STATUS_KEYS = Object.keys(STATUS_LABEL) as LetterStatus[]

const STATUS_STYLE: Record<LetterStatus, string> = {
  draft: 'bg-slate-100 text-slate-600',
  siap_cetak: 'bg-amber-50 text-amber-700',
  sudah_tandatangan: 'bg-emerald-50 text-emerald-700',
}

const CONTENT_PLACEHOLDER = `Dengan hormat,

Sehubungan dengan akan dilaksanakannya kegiatan ... pada hari ..., kami sampaikan kepada Bapak/Ibu bahwa ...

Demikian surat ini kami buat agar menjadi maklum. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.`

const EMPTY_FORM = {
  title: '',
  type: 'keterangan' as LetterType,
  recipient: '',
  date: toISODate(),
  content: '',
  status: 'draft' as LetterStatus,
  number: '', // kosong = otomatis
  manual: false,
}

type LetterForm = typeof EMPTY_FORM

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function LettersWorkspace() {
  const queryClient = useQueryClient()

  // filters
  const currentYear = String(new Date().getFullYear())
  const [yearFilter, setYearFilter] = useState(currentYear)
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  // form
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Letter | null>(null)
  const [form, setForm] = useState<LetterForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  // detail sheet
  const [detail, setDetail] = useState<Letter | null>(null)
  const [statusSaving, setStatusSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Letter | null>(null)
  const [deleting, setDeleting] = useState(false)

  // cetak: overlay khusus agar hasil cetak bersih (pola sama dengan modul Rapor)
  const [printing, setPrinting] = useState<Letter | null>(null)

  useEffect(() => {
    if (!printing) return
    const style = document.createElement('style')
    style.textContent = [
      '@media print {',
      '  html, body { overflow: visible !important; height: auto !important; background: #fff !important; }',
      '  body * { visibility: hidden !important; }',
      '  #letter-print, #letter-print * { visibility: visible !important; }',
      '  #letter-print {',
      '    position: absolute !important;',
      '    left: 0 !important; top: 0 !important;',
      '    width: 100% !important;',
      '    max-width: 100% !important;',
      '    overflow: visible !important;',
      '    background: #fff !important;',
      '  }',
      '}',
    ].join('\n')
    document.head.appendChild(style)
    const t = setTimeout(() => {
      try {
        window.print()
      } catch {
        // beberapa lingkungan headless tidak mendukung print — abaikan
      }
      setPrinting(null)
    }, 250)
    return () => {
      clearTimeout(t)
      style.remove()
    }
  }, [printing])

  /* ---- queries ---- */
  const lettersQ = useQuery({
    queryKey: ['letters', yearFilter, debouncedQ, typeFilter, statusFilter],
    queryFn: () =>
      apiGet<LettersResponse>(`/letters${qs({ year: yearFilter, q: debouncedQ, type: typeFilter, status: statusFilter })}`),
  })

  // statistik mengikuti filter tahun saja
  const statsQ = useQuery({
    queryKey: ['letters', 'stats', yearFilter],
    queryFn: () => apiGet<LettersResponse>(`/letters${qs({ year: yearFilter })}`),
  })

  const schoolQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolSettings>('/settings'),
  })

  const letters = lettersQ.data?.data ?? []
  const school = schoolQ.data
  const years = [...new Set([currentYear, ...(statsQ.data?.years ?? [])])].sort().reverse()
  const stats = useMemo(() => {
    const all = statsQ.data?.data ?? []
    return {
      total: statsQ.data?.total ?? 0,
      draft: all.filter((l) => l.status === 'draft').length,
      siap: all.filter((l) => l.status === 'siap_cetak').length,
      signed: all.filter((l) => l.status === 'sudah_tandatangan').length,
    }
  }, [statsQ.data])

  /* ---- form helpers ---- */
  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormOpen(true)
  }

  function openEdit(l: Letter) {
    setEditing(l)
    setForm({
      title: l.title,
      type: l.type,
      recipient: l.recipient,
      date: l.date ? l.date.slice(0, 10) : toISODate(),
      content: l.content,
      status: l.status,
      manual: true,
      // surat lama: ubah angka urutnya menjadi kotak nomor yang terkunci
      number:
        l.numberTemplate ??
        (l.sequence ? l.number.replace(new RegExp(`0*${l.sequence}(?!\\d)`), '{NOMOR}') : l.number),
    })
    setFormOpen(true)
  }

  // "tulis sendiri" wajib memuat {NOMOR}; nomor surat lama yang tidak diubah tetap boleh
  const numberInvalid =
    (form.manual || !!editing) &&
    !(editing && form.number === editing.number) &&
    form.number.split('{NOMOR}').length !== 2

  async function handleSave() {
    if (!form.title.trim() || !form.recipient.trim()) {
      toast.error('Judul dan penerima surat wajib diisi')
      return
    }
    if (numberInvalid) {
      toast.error('Nomor surat harus memuat satu {NOMOR}')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        const saved = await apiPatch<Letter>(`/letters/${editing.id}`, form)
        toast.success('Surat diperbarui', { description: form.title })
        if (detail?.id === editing.id) setDetail(saved)
      } else {
        await apiPost('/letters', form)
        toast.success('Surat baru dibuat', { description: form.title })
      }
      setFormOpen(false)
      // tampilkan tahun surat yang baru disimpan
      if (yearFilter !== 'all' && form.date) setYearFilter(form.date.slice(0, 4))
      queryClient.invalidateQueries({ queryKey: ['letter-format'] })
      queryClient.invalidateQueries({ queryKey: ['letters'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(next: LetterStatus) {
    if (!detail || detail.status === next) return
    setStatusSaving(true)
    try {
      await apiPatch(`/letters/${detail.id}`, { status: next })
      toast.success('Status surat diperbarui', {
        description: `${detail.number} → ${STATUS_LABEL[next]}`,
      })
      setDetail({ ...detail, status: next })
      queryClient.invalidateQueries({ queryKey: ['letters'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah status')
    } finally {
      setStatusSaving(false)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await apiDelete(`/letters/${confirmDelete.id}`)
      toast.success('Surat dihapus', { description: confirmDelete.number })
      setConfirmDelete(null)
      setDetail(null)
      queryClient.invalidateQueries({ queryKey: ['letter-format'] })
      queryClient.invalidateQueries({ queryKey: ['letters'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  /* ---------------- render ---------------- */

  return (
    <div>
      <PageHeader moduleKey="letters" subtitle="Buat, kelola, dan cetak surat resmi sekolah">
        <DataTransfer entity="letters" />
        <NumberFormatButton />
        <Button
          size="sm"
          onClick={openCreate}
          className="h-9 gap-1.5 rounded-xl bg-rose-600 text-white shadow-lg shadow-rose-600/20 transition-all hover:-translate-y-0.5 hover:bg-rose-700 hover:shadow-xl hover:shadow-rose-600/25"
        >
          <Plus className="h-4 w-4" />
          Buat Surat
        </Button>
      </PageHeader>

      {/* Stats */}
      <StatRow
        items={[
          { label: 'Total Surat', value: stats.total, sub: yearFilter === 'all' ? 'seluruh arsip' : `tahun ${yearFilter}`, icon: Mail, chip: 'bg-rose-100 text-rose-700' },
          { label: 'Draft', value: stats.draft, sub: 'belum final', icon: FileText, chip: 'bg-slate-100 text-slate-600' },
          { label: 'Siap Cetak', value: stats.siap, sub: 'menunggu cetak', icon: Printer, chip: 'bg-amber-100 text-amber-700' },
          { label: 'Ditandatangani', value: stats.signed, sub: 'surat final', icon: BadgeCheck, chip: 'bg-emerald-100 text-emerald-700' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, nomor, atau penerima surat…"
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
        <Select value={yearFilter} onValueChange={setYearFilter}>
          <SelectTrigger aria-label="Tahun surat" className="h-10 w-full rounded-xl border-border bg-background sm:w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={y}>Tahun {y}</SelectItem>
            ))}
            <SelectItem value="all">Semua Tahun</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[210px]">
            <SelectValue placeholder="Semua Jenis" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Jenis</SelectItem>
            {TYPE_KEYS.map((t) => (
              <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[180px]">
            <SelectValue placeholder="Semua Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            {STATUS_KEYS.map((s) => (
              <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {lettersQ.isError ? (
        <EmptyState
          icon={Mail}
          title="Gagal memuat arsip surat"
          desc="Periksa koneksi Anda lalu coba lagi."
          action={
            <Button
              onClick={() => lettersQ.refetch()}
              className="gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700"
            >
              <RotateCcw className="h-4 w-4" /> Coba Lagi
            </Button>
          }
        />
      ) : lettersQ.isLoading ? (
        <TableSkeleton rows={5} />
      ) : letters.length === 0 ? (
        <EmptyState
          icon={Mail}
          title={debouncedQ ? `Tidak ada surat yang cocok dengan "${debouncedQ}"` : yearFilter === 'all' ? 'Belum ada surat' : `Belum ada surat tahun ${yearFilter}`}
          desc={debouncedQ ? 'Coba kata kunci lain atau ubah filter jenis dan status.' : 'Mulai dengan membuat surat resmi pertama Anda.'}
          action={
            !debouncedQ ? (
              <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700">
                <Plus className="h-4 w-4" /> Buat Surat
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
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Nomor</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Judul &amp; Jenis</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Penerima</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {letters.map((l, i) => (
                  <motion.tr
                    key={l.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="cursor-pointer transition-colors hover:bg-rose-50/40"
                    onClick={() => setDetail(l)}
                  >
                    <td className="px-5 py-3">
                      <p className="whitespace-nowrap font-mono text-xs text-slate-600">{l.number}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[240px] truncate font-semibold text-slate-800">{l.title}</p>
                      <span className="mt-0.5 inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                        {TYPE_LABEL[l.type]}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[180px] truncate text-slate-700">{l.recipient}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="whitespace-nowrap text-slate-700">{formatDateIDShort(l.date)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', STATUS_STYLE[l.status])}>
                        {STATUS_LABEL[l.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setDetail(l)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          title="Lihat surat"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(l)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(l)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus"
                        >
                          <Trash2 className="h-4 w-4" />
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
            {letters.map((l, i) => (
              <motion.button
                key={l.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                onClick={() => setDetail(l)}
                className="w-full rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-colors hover:bg-rose-50/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate font-mono text-xs text-rose-600">{l.number}</p>
                  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', STATUS_STYLE[l.status])}>
                    {STATUS_LABEL[l.status]}
                  </span>
                </div>
                <p className="mt-1.5 truncate font-semibold text-slate-800">{l.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">Kepada: {l.recipient}</p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                    {TYPE_LABEL[l.type]}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{formatDateIDShort(l.date)}</span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3">
                  <span
                    onClick={(e) => {
                      e.stopPropagation()
                      setDetail(l)
                    }}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-sm font-medium text-white transition-colors hover:bg-rose-700"
                  >
                    <Eye className="h-4 w-4" /> Lihat
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation()
                      openEdit(l)
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Edit surat"
                  >
                    <Pencil className="h-4 w-4" />
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation()
                      setConfirmDelete(l)
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Hapus surat"
                  >
                    <Trash2 className="h-4 w-4" />
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        </>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <FileSignature className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Surat' : 'Buat Surat Baru'}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Judul Surat *" className="sm:col-span-2">
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="cth. Surat Keterangan Aktif Belajar"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Jenis Surat *">
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as LetterType }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPE_KEYS.map((t) => (
                    <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as LetterStatus }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_KEYS.map((s) => (
                    <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Penerima *" className="sm:col-span-2">
              <Input
                value={form.recipient}
                onChange={(e) => setForm((f) => ({ ...f, recipient: e.target.value }))}
                placeholder="cth. Yth. Bapak/Ibu Wali Murid Kelas 6"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Tanggal Surat">
              <Input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Nomor Surat" className="sm:col-span-2">
              <LetterNumberField
                value={form.number}
                onChange={(number) => setForm((f) => ({ ...f, number }))}
                manual={form.manual}
                onManual={(manual) => setForm((f) => ({ ...f, manual }))}
                date={form.date}
                editing={editing}
              />
            </Field>
            <Field label="Isi Surat" className="sm:col-span-2">
              <Textarea
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                placeholder={CONTENT_PLACEHOLDER}
                className="min-h-[160px] rounded-xl"
              />
            </Field>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving || numberInvalid} className="h-10 gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Buat Surat'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail sheet — official letter preview */}
      <Sheet open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto p-0 sm:max-w-2xl">
          <SheetHeader className="sr-only">
            <SheetTitle>Pratinjau surat</SheetTitle>
          </SheetHeader>
          {detail && (
            <div className="flex h-full flex-col">
              <div className="no-print border-b border-border/80 bg-card px-5 pb-4 pt-5 pr-12">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">
                      {TYPE_LABEL[detail.type]}
                    </p>
                    <h2 className="mt-1 truncate text-base font-bold text-slate-900">{detail.title}</h2>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">{detail.number}</p>
                  </div>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold', STATUS_STYLE[detail.status])}>
                    {STATUS_LABEL[detail.status]}
                  </span>
                </div>
              </div>

              <div className="flex-1 p-4 sm:p-5">
                {/* Halaman surat */}
                <LetterDocument letter={detail} school={school} />

                {/* Aksi */}
                <div className="no-print mt-5 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs font-medium text-muted-foreground">Ubah Status:</span>
                    {STATUS_KEYS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={detail.status === s || statusSaving}
                        onClick={() => handleStatus(s)}
                        className={cn(
                          'h-9 rounded-xl px-3 text-xs font-semibold transition-colors disabled:pointer-events-none',
                          detail.status === s
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50'
                        )}
                      >
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                    {statusSaving && <Loader2 className="h-4 w-4 animate-spin text-rose-500" />}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <HandwrittenText className="text-sm text-rose-400 -rotate-1">
                      cek lagi sebelum dicetak ya~
                    </HandwrittenText>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          openEdit(detail)
                          setDetail(null)
                        }}
                        className="h-10 gap-1.5 rounded-xl border-border text-slate-600 hover:bg-muted"
                      >
                        <Pencil className="h-4 w-4" /> Edit
                      </Button>
                      <Button
                        onClick={() => setPrinting(detail)}
                        className="h-10 gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700"
                      >
                        <Printer className="h-4 w-4" /> Cetak
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setConfirmDelete(detail)}
                        className="h-10 gap-1.5 rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="hidden sm:inline">Hapus</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Overlay khusus cetak — hanya tampil sekejap sebelum dialog cetak terbuka */}
      {printing && (
        <div id="letter-print" className="fixed inset-0 z-[100] overflow-auto bg-white">
          <div className="no-print flex items-center justify-center gap-2 bg-rose-50 py-2.5 text-sm font-medium text-rose-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            Menyiapkan surat untuk dicetak…
          </div>
          <div className="p-4 sm:p-8">
            <div className="mx-auto max-w-2xl">
              <LetterDocument letter={printing} school={school} />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title="Hapus surat ini?"
        desc={`Surat "${confirmDelete?.title ?? ''}" (${confirmDelete?.number ?? ''}) akan dihapus permanen dari arsip. Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}

/* ---------------- small local components ---------------- */

/** Halaman surat resmi — dipakai di pratinjau Sheet & overlay cetak */
function LetterDocument({ letter, school }: { letter: Letter; school?: SchoolSettings | null }) {
  // kop surat: pakai teks/logo kustom bila diatur, jika tidak pakai profil sekolah
  const kopLine1 = school?.kopLine1 || ''
  const kopLine2 = school?.kopLine2 || ''
  const kopLine3 = school?.kopLine3 || school?.name || 'Sekolah Dasar'
  const kopAddress =
    school?.kopAddress ||
    (school ? [school.address, school.district, school.city].filter(Boolean).join(', ') : '')
  const kopContact =
    school?.kopContact ||
    (school ? `Telp. ${school.phone}${school.email ? ` · ${school.email}` : ''}` : '')
  return (
    <div className="rounded-2xl border border-border/80 bg-white p-5 shadow-sm print:border-0 print:shadow-none sm:p-8">
      {/* Kop surat */}
      <div className="flex items-center gap-4">
        {school?.kopLogo ? (
           
          <img
            src={school.kopLogo}
            alt={`Logo ${kopLine3}`}
            className="h-14 w-14 shrink-0 object-contain"
          />
        ) : (
          <Image
            src="/logo.svg"
            alt={`Logo ${kopLine3}`}
            width={56}
            height={56}
            className="h-14 w-14 shrink-0"
          />
        )}
        <div className="min-w-0 flex-1 text-center">
          {kopLine1 && (
            <p className="text-[13px] font-bold uppercase tracking-wide text-slate-900">{kopLine1}</p>
          )}
          {kopLine2 && (
            <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-800">{kopLine2}</p>
          )}
          <p className="text-[15px] font-bold uppercase tracking-wide text-slate-900">{kopLine3}</p>
          {kopAddress && (
            <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{kopAddress}</p>
          )}
          {kopContact && <p className="text-[11px] text-slate-600">{kopContact}</p>}
        </div>
        <div className="w-14 shrink-0 sm:w-20" aria-hidden />
      </div>
      <div className="mt-3 border-b-2 border-slate-900" />
      <div className="mt-[3px] border-b border-slate-900" />

      {/* Isi surat */}
      <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-800">
        <p>
          Nomor: <span className="font-mono">{letter.number}</span>
        </p>
        <p className="text-center text-base font-bold uppercase">{letter.title}</p>
        {letter.recipient && (
          <p className="text-slate-700">Kepada: {letter.recipient}</p>
        )}
        <p className="whitespace-pre-line text-justify">{letter.content || '(Isi surat belum diisi.)'}</p>
        <p className="text-justify">
          Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.
        </p>
      </div>

      {/* Tanda tangan */}
      <div className="mt-8 flex justify-end">
        <div className="w-60 text-center text-sm">
          <p className="text-slate-800">
            {(school?.city ?? 'Bandung').replace(/^Kota\s+/, '')}, {formatDateIDLong(letter.date)}
          </p>
          <p className="mt-1 text-slate-800">Kepala Sekolah</p>
          <p className="my-8 text-xs italic text-slate-400">(ttd.)</p>
          <p className="font-semibold text-slate-900 underline">{school?.principal ?? '-'}</p>
        </div>
      </div>
    </div>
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
