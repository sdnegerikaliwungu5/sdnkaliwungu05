'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  Check,
  Users,
  UserCheck,
  Clock,
  UserX,
  UserPlus,
  Phone,
  MapPin,
  Cake,
  School,
  StickyNote,
  Award,
  Megaphone,
  CalendarDays,
  RotateCcw,
  Settings2,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { useAuthUI } from '@/lib/auth-store'
import { avatarColor, formatDateID, getInitials, toISODate } from '@/lib/format'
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

type PpdbStatus = 'Menunggu' | 'Diterima' | 'Ditolak'

interface Applicant {
  id: number
  regNumber: string
  fullName: string
  nisn: string | null
  birthPlace: string | null
  birthDate: string | null
  gender: string
  previousSchool: string | null
  address: string | null
  parentName: string | null
  parentPhone: string | null
  testScore: string | null
  notes: string | null
  status: PpdbStatus
  registeredAt: string
}

interface PpdbResponse {
  data: Applicant[]
  summary: { total: number; diterima: number; menunggu: number; ditolak: number }
  year: string
  years: string[]
}

interface SchoolInfo {
  name: string
  ppdbOpen: boolean
  ppdbYear: string | null
  ppdbAnnounce: string | null
}

const STATUS_STYLES: Record<PpdbStatus, string> = {
  Menunggu: 'bg-amber-50 text-amber-700',
  Diterima: 'bg-emerald-50 text-emerald-700',
  Ditolak: 'bg-rose-50 text-rose-700',
}

const STATUS_TABS: { value: string; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'Menunggu', label: 'Menunggu' },
  { value: 'Diterima', label: 'Diterima' },
  { value: 'Ditolak', label: 'Ditolak' },
]

const EMPTY_FORM = {
  fullName: '',
  nisn: '',
  birthPlace: '',
  birthDate: '',
  gender: 'L',
  previousSchool: '',
  address: '',
  parentName: '',
  parentPhone: '',
  testScore: '',
  notes: '',
  registeredAt: '',
}

type ApplicantForm = typeof EMPTY_FORM

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function PpdbWorkspace() {
  const queryClient = useQueryClient()
  const { user } = useAuthUI()

  // filters
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [statusFilter, setStatusFilter] = useState('all')
  const [yearFilter, setYearFilter] = useState('') // '' = tahun penerimaan yang aktif

  // ui state
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Applicant | null>(null)
  const [form, setForm] = useState<ApplicantForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState<Applicant | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Applicant | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  const ppdbQ = useQuery({
    queryKey: ['ppdb', debouncedQ, yearFilter],
    queryFn: () => apiGet<PpdbResponse>(`/ppdb${qs({ q: debouncedQ, year: yearFilter })}`),
    placeholderData: (prev) => prev,
  })
  const schoolQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolInfo>('/settings'),
  })

  const summary = ppdbQ.data?.summary
  // status tab filtering is applied client-side so the summary stats stay global
  const applicants = (ppdbQ.data?.data ?? []).filter(
    (a) => statusFilter === 'all' || a.status === statusFilter
  )

  /* ---- helpers ---- */
  function openCreate() {
    setEditing(null)
    setForm({ ...EMPTY_FORM, registeredAt: toISODate() })
    setFormOpen(true)
  }

  function openEdit(a: Applicant) {
    setEditing(a)
    setForm({
      fullName: a.fullName,
      nisn: a.nisn ?? '',
      birthPlace: a.birthPlace ?? '',
      birthDate: a.birthDate ?? '',
      gender: a.gender,
      previousSchool: a.previousSchool ?? '',
      address: a.address ?? '',
      parentName: a.parentName ?? '',
      parentPhone: a.parentPhone ?? '',
      testScore: a.testScore ?? '',
      notes: a.notes ?? '',
      registeredAt: a.registeredAt?.slice(0, 10) ?? '',
    })
    setFormOpen(true)
  }

  async function handleSave() {
    if (!form.fullName.trim()) {
      toast.error('Nama lengkap wajib diisi')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await apiPatch(`/ppdb/${editing.id}`, form)
        toast.success('Data pendaftar diperbarui', { description: form.fullName })
      } else {
        const created = await apiPost<Applicant>('/ppdb', form)
        toast.success('Pendaftar baru ditambahkan', {
          description: `${created.fullName} — ${created.regNumber}`,
        })
      }
      setFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['ppdb'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(a: Applicant, status: PpdbStatus) {
    setBusyId(a.id)
    try {
      await apiPatch(`/ppdb/${a.id}`, { status })
      if (status === 'Diterima') {
        toast.success(`🎉 ${a.fullName} diterima!`, {
          description: `Selamat datang di ${schoolQ.data?.name ?? 'sekolah kita'}`,
        })
      } else if (status === 'Ditolak') {
        toast.warning(`Pendaftaran ${a.fullName} ditolak`, {
          description: 'Status pendaftar diperbarui.',
        })
      } else {
        toast.info('Status dikembalikan ke Menunggu', { description: a.fullName })
      }
      setDetail((d) => (d && d.id === a.id ? { ...d, status } : d))
      queryClient.invalidateQueries({ queryKey: ['ppdb'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah status')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await apiDelete(`/ppdb/${confirmDelete.id}`)
      toast.success('Data pendaftar dihapus', { description: confirmDelete.fullName })
      setConfirmDelete(null)
      setDetail(null)
      queryClient.invalidateQueries({ queryKey: ['ppdb'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  const tabCounts: Record<string, number | undefined> = {
    all: summary?.total,
    Menunggu: summary?.menunggu,
    Diterima: summary?.diterima,
    Ditolak: summary?.ditolak,
  }

  return (
    <div>
      <PageHeader moduleKey="ppdb" subtitle="Pantau dan kelola pendaftaran peserta didik baru">
        <DataTransfer entity="ppdb" />
        <Button
          size="sm"
          onClick={openCreate}
          className="h-9 gap-1.5 rounded-xl bg-sky-600 text-white shadow-lg shadow-sky-600/25 transition-all hover:-translate-y-0.5 hover:bg-sky-700 hover:shadow-xl hover:shadow-sky-600/30"
        >
          <Plus className="h-4 w-4" />
          Tambah Pendaftar
        </Button>
      </PageHeader>

      {/* PPDB open banner */}
      {schoolQ.data?.ppdbOpen && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-5 flex items-start gap-3.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 shadow-sm"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 shadow-sm">
            <Megaphone className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <p className="text-sm font-semibold text-sky-900">PPDB Sedang Dibuka</p>
              <HandwrittenText className="text-sm text-sky-700/80">
                buruan daftar, kuota terbatas~
              </HandwrittenText>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-sky-800/90">
              {schoolQ.data.ppdbAnnounce ||
                'Silakan hubungi kantor sekolah untuk informasi pendaftaran lebih lanjut.'}
            </p>
          </div>
        </motion.div>
      )}

      {/* Pengaturan PPDB — pindahan dari modul Pengaturan */}
      {user?.role !== 'guru' && <PpdbSettingsCard />}

      {/* Stats */}
      <StatRow
        items={[
          { label: 'Total Pendaftar', value: summary?.total ?? '…', sub: 'seluruh pendaftar', icon: Users, chip: 'bg-sky-100 text-sky-700' },
          { label: 'Diterima', value: summary?.diterima ?? '…', sub: 'siswa baru', icon: UserCheck, chip: 'bg-emerald-100 text-emerald-700' },
          { label: 'Menunggu', value: summary?.menunggu ?? '…', sub: 'menunggu keputusan', icon: Clock, chip: 'bg-amber-100 text-amber-700' },
          { label: 'Ditolak', value: summary?.ditolak ?? '…', sub: 'tidak diterima', icon: UserX, chip: 'bg-rose-100 text-rose-700' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, no. pendaftaran, atau orang tua…"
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
        <select
          value={yearFilter || ppdbQ.data?.year || ''}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="Tahun ajaran penerimaan"
          className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
        >
          {ppdbQ.data?.years.map((y) => (
            <option key={y} value={y}>
              PPDB {y}
            </option>
          ))}
        </select>
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList className="h-10 w-full rounded-xl p-1 sm:w-auto">
            {STATUS_TABS.map((t) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="rounded-lg px-3 text-xs font-medium data-[state=active]:text-sky-700 sm:text-sm"
              >
                {t.label}
                {tabCounts[t.value] !== undefined && (
                  <span className="ml-1 text-[10px] text-muted-foreground">{tabCounts[t.value]}</span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Content */}
      {ppdbQ.isError ? (
        <EmptyState
          icon={UserPlus}
          title="Gagal memuat data pendaftar"
          desc="Periksa koneksi Anda lalu coba lagi."
          action={
            <Button
              onClick={() => ppdbQ.refetch()}
              className="gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700"
            >
              <RotateCcw className="h-4 w-4" /> Coba Lagi
            </Button>
          }
        />
      ) : ppdbQ.isLoading ? (
        <TableSkeleton rows={6} />
      ) : applicants.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title={debouncedQ ? `Tidak ada pendaftar yang cocok dengan "${debouncedQ}"` : 'Belum ada pendaftar'}
          desc={
            debouncedQ
              ? 'Coba kata kunci lain atau ubah filter status.'
              : statusFilter !== 'all'
                ? `Tidak ada pendaftar dengan status ${statusFilter}.`
                : 'Tambahkan pendaftar datang langsung atau tunggu pendaftaran online.'
          }
          action={
            !debouncedQ && statusFilter === 'all' ? (
              <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700">
                <Plus className="h-4 w-4" /> Tambah Pendaftar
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
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Pendaftar</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">JK</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Asal Sekolah</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Orang Tua</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Nilai Tes</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {applicants.map((a, i) => (
                  <motion.tr
                    key={a.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="cursor-pointer transition-colors hover:bg-sky-50/40"
                    onClick={() => setDetail(a)}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', avatarColor(a.fullName))}>
                          {getInitials(a.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{a.fullName}</p>
                          <p className="font-mono text-xs text-muted-foreground">{a.regNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold', a.gender === 'L' ? 'bg-sky-100 text-sky-700' : 'bg-pink-100 text-pink-700')}>
                        {a.gender}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[150px] truncate text-slate-700">{a.previousSchool || '-'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[160px] truncate text-slate-700">{a.parentName ?? '-'}</p>
                      <p className="text-xs text-muted-foreground">{a.parentPhone ?? ''}</p>
                    </td>
                    <td className="px-3 py-3">
                      {a.testScore ? (
                        <span className="font-semibold text-slate-800">{a.testScore}</span>
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', STATUS_STYLES[a.status] ?? 'bg-slate-100 text-slate-600')}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {a.status === 'Menunggu' && (
                          <>
                            <button
                              onClick={() => handleStatus(a, 'Diterima')}
                              disabled={busyId === a.id}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                              title="Terima"
                            >
                              {busyId === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                            </button>
                            <button
                              onClick={() => handleStatus(a, 'Ditolak')}
                              disabled={busyId === a.id}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                              title="Tolak"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => openEdit(a)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-sky-50 hover:text-sky-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(a)}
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
            {applicants.map((a, i) => (
              <motion.div
                key={a.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                onClick={() => setDetail(a)}
                className="cursor-pointer rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition-colors hover:bg-sky-50/40"
              >
                <div className="flex items-center gap-3">
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', avatarColor(a.fullName))}>
                    {getInitials(a.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{a.fullName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{a.regNumber}</p>
                  </div>
                  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', STATUS_STYLES[a.status] ?? 'bg-slate-100 text-slate-600')}>
                    {a.status}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <span className="truncate text-xs text-muted-foreground">
                    Ortu: {a.parentName ?? '-'}{a.parentPhone ? ` · ${a.parentPhone}` : ''}
                  </span>
                  <span className="shrink-0 text-xs font-medium text-slate-600">
                    Nilai: {a.testScore || '–'}
                  </span>
                </div>
                {a.status === 'Menunggu' && (
                  <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handleStatus(a, 'Diterima')}
                      disabled={busyId === a.id}
                      className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-100 active:bg-emerald-100 disabled:opacity-60"
                    >
                      {busyId === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      Terima
                    </button>
                    <button
                      onClick={() => handleStatus(a, 'Ditolak')}
                      disabled={busyId === a.id}
                      className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100 active:bg-rose-100 disabled:opacity-60"
                    >
                      <X className="h-4 w-4" />
                      Tolak
                    </button>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <UserPlus className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Data Pendaftar' : 'Tambah Pendaftar Baru'}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nama Lengkap *" className="sm:col-span-2">
              <Input value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} placeholder="cth. Aisyah Putri Ramadhani" className="h-10 rounded-xl" />
            </Field>
            <Field label="NISN">
              <Input value={form.nisn} onChange={(e) => setForm((f) => ({ ...f, nisn: e.target.value }))} placeholder="10 digit" className="h-10 rounded-xl" />
            </Field>
            <Field label="Jenis Kelamin *">
              <Select value={form.gender} onValueChange={(v) => setForm((f) => ({ ...f, gender: v }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="L">Laki-laki</SelectItem>
                  <SelectItem value="P">Perempuan</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tempat Lahir">
              <Input value={form.birthPlace} onChange={(e) => setForm((f) => ({ ...f, birthPlace: e.target.value }))} placeholder="cth. Bandung" className="h-10 rounded-xl" />
            </Field>
            <Field label="Tanggal Lahir">
              <Input type="date" value={form.birthDate} onChange={(e) => setForm((f) => ({ ...f, birthDate: e.target.value }))} className="h-10 rounded-xl" />
            </Field>
            <Field label="Asal Sekolah" className="sm:col-span-2">
              <Input value={form.previousSchool} onChange={(e) => setForm((f) => ({ ...f, previousSchool: e.target.value }))} placeholder="cth. TK Al-Hikmah" className="h-10 rounded-xl" />
            </Field>
            <Field label="Alamat" className="sm:col-span-2">
              <Textarea value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="Alamat tempat tinggal" className="min-h-[72px] rounded-xl" />
            </Field>
            <Field label="Nama Orang Tua / Wali">
              <Input value={form.parentName} onChange={(e) => setForm((f) => ({ ...f, parentName: e.target.value }))} placeholder="cth. Ibu Siti Aminah" className="h-10 rounded-xl" />
            </Field>
            <Field label="No. HP Orang Tua">
              <Input value={form.parentPhone} onChange={(e) => setForm((f) => ({ ...f, parentPhone: e.target.value }))} placeholder="08xxxxxxxxxx" className="h-10 rounded-xl" />
            </Field>
            <Field label="Nilai Tes">
              <Input value={form.testScore} onChange={(e) => setForm((f) => ({ ...f, testScore: e.target.value }))} placeholder="cth. 85" className="h-10 rounded-xl" />
            </Field>
            <Field label="Tanggal Daftar">
              <Input type="date" value={form.registeredAt} onChange={(e) => setForm((f) => ({ ...f, registeredAt: e.target.value }))} className="h-10 rounded-xl" />
            </Field>
            <Field label="Catatan" className="sm:col-span-2">
              <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Catatan tambahan, cth. berkas belum lengkap" className="min-h-[64px] rounded-xl" />
            </Field>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving} className="h-10 gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Tambah Pendaftar'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail sheet */}
      <Sheet open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto p-0 sm:max-w-md">
          <SheetHeader className="sr-only">
            <SheetTitle>Detail pendaftar</SheetTitle>
          </SheetHeader>
          {detail && (
            <div className="flex h-full flex-col">
              <div className="bg-gradient-to-br from-sky-500 to-sky-600 p-5 pb-6 text-white">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-lg font-bold backdrop-blur-sm">
                    {getInitials(detail.fullName)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold">{detail.fullName}</h2>
                    <p className="font-mono text-xs text-white/80">{detail.regNumber}</p>
                    <p className="mt-0.5 text-sm text-white/80">
                      Daftar: {detail.registeredAt ? formatDateID(detail.registeredAt) : '-'}
                    </p>
                  </div>
                </div>
                <div className="mt-3.5">
                  <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', detail.status === 'Diterima' ? 'bg-emerald-500/90 text-white' : detail.status === 'Ditolak' ? 'bg-rose-500/90 text-white' : 'bg-amber-400/90 text-amber-950')}>
                    {detail.status}
                  </span>
                </div>
              </div>
              <div className="flex-1 space-y-4 p-5">
                <div className="grid grid-cols-2 gap-3">
                  <InfoTile icon={StickyNote} label="NISN" value={detail.nisn ?? '-'} mono />
                  <InfoTile icon={Cake} label="Tempat, Tgl Lahir" value={detail.birthPlace || detail.birthDate ? `${detail.birthPlace ?? '-'}${detail.birthDate ? ', ' + formatDateID(detail.birthDate) : ''}` : '-'} />
                  <InfoTile icon={Users} label="Jenis Kelamin" value={detail.gender === 'L' ? 'Laki-laki' : 'Perempuan'} />
                  <InfoTile icon={School} label="Asal Sekolah" value={detail.previousSchool ?? '-'} />
                  <InfoTile icon={UserCheck} label="Nama Orang Tua" value={detail.parentName ?? '-'} />
                  <InfoTile icon={Phone} label="HP Orang Tua" value={detail.parentPhone ?? '-'} />
                  <InfoTile icon={Award} label="Nilai Tes" value={detail.testScore ?? '-'} />
                  <InfoTile icon={CalendarDays} label="Tanggal Daftar" value={detail.registeredAt ? formatDateID(detail.registeredAt) : '-'} />
                </div>
                <div className="rounded-xl border border-border/70 bg-card p-3.5">
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <MapPin className="h-3 w-3" /> Alamat
                  </p>
                  <p className="text-sm text-slate-700">{detail.address ?? '-'}</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-card p-3.5">
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <StickyNote className="h-3 w-3" /> Catatan
                  </p>
                  <p className="text-sm text-slate-700">{detail.notes || 'Tidak ada catatan.'}</p>
                </div>

                {/* Status actions */}
                <div className="space-y-2 rounded-xl border border-sky-100 bg-sky-50/60 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">Ubah Status</p>
                  {detail.status === 'Menunggu' ? (
                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleStatus(detail, 'Diterima')}
                        disabled={busyId === detail.id}
                        className="h-10 flex-1 gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700"
                      >
                        {busyId === detail.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        Terima
                      </Button>
                      <Button
                        onClick={() => handleStatus(detail, 'Ditolak')}
                        disabled={busyId === detail.id}
                        className="h-10 flex-1 gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700"
                      >
                        <X className="h-4 w-4" />
                        Tolak
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={() => handleStatus(detail, 'Menunggu')}
                      disabled={busyId === detail.id}
                      variant="outline"
                      className="h-10 w-full gap-1.5 rounded-xl border-amber-200 bg-card text-amber-700 hover:bg-amber-50"
                    >
                      {busyId === detail.id && <Loader2 className="h-4 w-4 animate-spin" />}
                      Ubah ke Menunggu
                    </Button>
                  )}
                </div>

                <div className="flex gap-2 pt-1">
                  <Button
                    onClick={() => {
                      openEdit(detail)
                      setDetail(null)
                    }}
                    className="h-10 flex-1 gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700"
                  >
                    <Pencil className="h-4 w-4" /> Edit Data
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
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title="Hapus data pendaftar?"
        desc={`Data pendaftaran ${confirmDelete?.fullName ?? ''} (${confirmDelete?.regNumber ?? ''}) akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}

/* ---------------- small local components ---------------- */

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-xs font-medium text-slate-600">{label}</Label>
      {children}
    </div>
  )
}

function InfoTile({ icon: Icon, label, value, mono }: { icon: React.ElementType; label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3.5">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <Icon className="h-3 w-3" /> {label}
      </p>
      <p className={cn('text-sm font-medium text-slate-800', mono && 'font-mono')}>{value}</p>
    </div>
  )
}

/* ---------------- pengaturan PPDB (pindahan dari modul Pengaturan) ---------------- */

/** Buka/tutup PPDB, tahun penerimaan, dan teks pengumuman — kini milik modul PPDB sendiri. */
function PpdbSettingsCard() {
  const queryClient = useQueryClient()
  const schoolQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolInfo>('/settings'),
  })
  const [form, setForm] = useState<{ open: boolean; year: string; announce: string } | null>(null)
  const [saving, setSaving] = useState(false)

  const data = schoolQ.data
  // inisialisasi form sekali saat data tiba; ikut diperbarui bila disimpan di perangkat lain
  const current = { open: data?.ppdbOpen ?? false, year: data?.ppdbYear ?? '', announce: data?.ppdbAnnounce ?? '' }
  const active = form ?? current
  const dirty = !!form && (form.open !== current.open || form.year !== current.year || form.announce !== current.announce)

  const patch = (k: 'open' | 'year' | 'announce', v: string | boolean) =>
    setForm({ ...active, [k]: v } as { open: boolean; year: string; announce: string })

  async function save() {
    setSaving(true)
    try {
      await apiPatch('/settings', {
        ppdbOpen: active.open,
        ppdbYear: active.year,
        ppdbAnnounce: active.announce,
      })
      setForm(null)
      await queryClient.invalidateQueries({ queryKey: ['school'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Pengaturan PPDB tersimpan', {
        description: `Pendaftaran ${active.open ? 'dibuka' : 'ditutup'}${active.year ? ` — PPDB ${active.year}` : ''}`,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan pengaturan PPDB')
    } finally {
      setSaving(false)
    }
  }

  if (schoolQ.isLoading || !data) {
    return <div className="mb-5 h-32 animate-pulse rounded-2xl border border-border/70 bg-muted/40" />
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="mb-5 overflow-hidden rounded-2xl border border-sky-200/80 bg-card shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-border/70 bg-muted/40 px-4 py-3 sm:flex-row sm:items-center">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 shadow-sm">
          <Settings2 className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-800">Pengaturan PPDB</h2>
          <p className="text-xs text-muted-foreground">Buka/tutup pendaftaran, tahun penerimaan, dan pengumuman</p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <Label htmlFor="ppdb-open-switch" className="text-sm font-semibold text-slate-700">
            PPDB {active.open ? 'Dibuka' : 'Ditutup'}
          </Label>
          <Switch
            id="ppdb-open-switch"
            checked={active.open}
            onCheckedChange={(v) => patch('open', v)}
            className="data-[state=checked]:bg-sky-600"
          />
        </div>
      </div>

      <div className="space-y-3 p-4">
        {active.open && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tahun Ajaran Penerimaan">
              <Input
                value={active.year}
                onChange={(e) => patch('year', e.target.value)}
                placeholder="cth. 2027/2028"
                className="h-10 rounded-xl"
              />
              <p className="text-xs text-muted-foreground">Kosongkan untuk memakai tahun sesudah tahun ajaran berjalan.</p>
            </Field>
            <Field label="Teks Pengumuman" className="sm:col-span-2">
              <Textarea
                value={active.announce}
                onChange={(e) => patch('announce', e.target.value)}
                placeholder="cth. Pendaftaran peserta didik baru dibuka 1 Januari – 28 Februari…"
                className="min-h-[72px] rounded-xl"
              />
            </Field>
          </div>
        )}
        {!active.open && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Banner pendaftaran di halaman depan sekolah disembunyikan selama PPDB ditutup. Nyalakan sakelar di atas untuk membuka pendaftaran.
          </p>
        )}
        <div className="flex items-center justify-end gap-2">
          {dirty && <span className="text-xs text-muted-foreground">Ada perubahan belum disimpan</span>}
          <Button
            size="sm"
            onClick={save}
            disabled={!dirty || saving}
            className="h-9 gap-1.5 rounded-xl bg-sky-600 text-white shadow-lg shadow-sky-600/20 hover:bg-sky-700 disabled:pointer-events-auto disabled:opacity-50 disabled:shadow-none"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Simpan Pengaturan PPDB
          </Button>
        </div>
      </div>
    </motion.section>
  )
}
