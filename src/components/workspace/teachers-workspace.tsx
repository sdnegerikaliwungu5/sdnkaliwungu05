'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  UsersRound,
  UserCheck,
  CalendarOff,
  GraduationCap,
  Phone,
  Mail,
  MapPin,
  Cake,
  UserRound,
  Briefcase,
  BookOpen,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { useDebounced } from '@/hooks/use-debounced'
import { avatarColor, formatDateID, getInitials } from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { DataTransfer } from '@/components/shared/data-transfer'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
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
import { HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

interface Teacher {
  id: number
  nip: string | null
  name: string
  gender: string
  position: string | null
  subject: string | null
  status: string
  birthPlace: string | null
  birthDate: string | null
  address: string | null
  phone: string | null
  email: string | null
  joinYear: number | null
  classrooms: { id: number; name: string }[]
}

interface TeachersResponse {
  data: Teacher[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

const EMPTY_FORM = {
  name: '',
  nip: '',
  gender: 'L',
  position: '',
  subject: '',
  status: 'Aktif',
  birthPlace: '',
  birthDate: '',
  phone: '',
  email: '',
  joinYear: '',
  address: '',
  classIds: [] as number[],
}

type TeacherForm = typeof EMPTY_FORM

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function TeachersWorkspace() {
  const queryClient = useQueryClient()
  // wali kelas hanya diatur admin/operator (menentukan tanda tangan rapor)
  const canSetHomeroom = useAuthUI((s) => s.user?.role !== 'guru')
  const classesQ = useQuery({
    queryKey: ['classes'],
    queryFn: () => apiGet<{ id: number; name: string; homeroomTeacher: { id: number; name: string } | null }[]>('/classes'),
  })
  const classes = [...(classesQ.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }))

  // filters
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)

  // ui state
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Teacher | null>(null)
  const [form, setForm] = useState<TeacherForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState<Teacher | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Teacher | null>(null)
  const [deleting, setDeleting] = useState(false)

  const params = qs({ q: debouncedQ, status: statusFilter, page, perPage: 10 })
  const teachersQ = useQuery({
    queryKey: ['teachers', debouncedQ, statusFilter, page],
    queryFn: () => apiGet<TeachersResponse>(`/teachers${params}`),
    placeholderData: (prev) => prev,
  })

  const teachers = teachersQ.data?.data ?? []

  // reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [debouncedQ, statusFilter])

  /* ---- form helpers ---- */
  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormOpen(true)
  }

  function openEdit(t: Teacher) {
    setEditing(t)
    setForm({
      name: t.name,
      nip: t.nip ?? '',
      gender: t.gender,
      position: t.position ?? '',
      subject: t.subject ?? '',
      status: t.status,
      birthPlace: t.birthPlace ?? '',
      birthDate: t.birthDate ?? '',
      phone: t.phone ?? '',
      email: t.email ?? '',
      joinYear: t.joinYear ? String(t.joinYear) : '',
      address: t.address ?? '',
      classIds: (t.classrooms ?? []).map((c) => c.id),
    })
    setFormOpen(true)
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error('Nama wajib diisi')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        nip: form.nip.trim(),
        gender: form.gender,
        position: form.position,
        subject: form.subject,
        status: form.status,
        birthPlace: form.birthPlace,
        birthDate: form.birthDate,
        phone: form.phone,
        email: form.email,
        joinYear: form.joinYear ? Number(form.joinYear) : null,
        address: form.address,
        // hanya dikirim bila diubah
        ...(canSetHomeroom && String([...form.classIds].sort()) !== String((editing?.classrooms ?? []).map((c) => c.id).sort())
          ? { homeroomClassIds: form.classIds }
          : {}),
      }
      if (editing) {
        await apiPatch(`/teachers/${editing.id}`, payload)
        toast.success('Data guru diperbarui', { description: form.name })
      } else {
        await apiPost('/teachers', payload)
        toast.success('Guru baru ditambahkan', { description: `${form.name} bergabung dengan ${form.position || 'status guru'}` })
      }
      setFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['teachers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      for (const key of ['classes', 'report-cards', 'teachers-all']) queryClient.invalidateQueries({ queryKey: [key] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await apiDelete(`/teachers/${confirmDelete.id}`)
      toast.success('Data guru dihapus', { description: confirmDelete.name })
      setConfirmDelete(null)
      setDetail(null)
      queryClient.invalidateQueries({ queryKey: ['teachers'] })
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  const stats = useMemo(() => {
    const all = teachersQ.data?.data ?? []
    return {
      total: teachersQ.data?.total ?? 0,
      aktif: all.filter((t) => t.status === 'Aktif').length,
      cuti: all.filter((t) => t.status === 'Cuti').length,
      kelas: all.filter((t) => (t.position ?? '').startsWith('Guru Kelas')).length,
    }
  }, [teachersQ.data])

  const totalPages = teachersQ.data?.totalPages ?? 1

  return (
    <div>
      <PageHeader moduleKey="teachers" subtitle="Kelola data guru dan tenaga pendidik sekolah">
        <DataTransfer entity="teachers" />
        <Button
          size="sm"
          onClick={openCreate}
          className="h-9 gap-1.5 rounded-xl bg-teal-600 text-white shadow-lg shadow-teal-600/20 transition-all hover:-translate-y-0.5 hover:bg-teal-700 hover:shadow-xl hover:shadow-teal-600/30"
        >
          <Plus className="h-4 w-4" />
          Tambah Guru
        </Button>
      </PageHeader>

      {/* Stats */}
      <StatRow
        items={[
          { label: 'Total Guru', value: stats.total, sub: 'seluruh tenaga pendidik', icon: UsersRound, chip: 'bg-teal-100 text-teal-700' },
          { label: 'Guru Aktif', value: stats.aktif, sub: 'pada halaman ini', icon: UserCheck, chip: 'bg-emerald-100 text-emerald-700' },
          { label: 'Sedang Cuti', value: stats.cuti, sub: 'pada halaman ini', icon: CalendarOff, chip: 'bg-amber-100 text-amber-700' },
          { label: 'Guru Kelas', value: stats.kelas, sub: 'pada halaman ini', icon: GraduationCap, chip: 'bg-brand-100 text-brand-700' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, NIP, atau mata pelajaran…"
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
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[150px]">
            <SelectValue placeholder="Semua Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            <SelectItem value="Aktif">Aktif</SelectItem>
            <SelectItem value="Cuti">Cuti</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {teachersQ.isLoading ? (
        <TableSkeleton rows={6} />
      ) : teachers.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={debouncedQ ? `Tidak ada guru yang cocok dengan "${debouncedQ}"` : 'Belum ada data guru'}
          desc={debouncedQ ? 'Coba kata kunci lain atau ubah filter status.' : 'Mulai dengan menambahkan guru pertama Anda.'}
          action={
            !debouncedQ ? (
              <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700">
                <Plus className="h-4 w-4" /> Tambah Guru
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
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Guru</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">JK</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Jabatan</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Wali Kelas</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Mapel</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">No Telp</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {teachers.map((t, i) => (
                  <motion.tr
                    key={t.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="cursor-pointer transition-colors hover:bg-teal-50/40"
                    onClick={() => setDetail(t)}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', avatarColor(t.name))}>
                          {getInitials(t.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{t.name}</p>
                          <p className="font-mono text-xs text-muted-foreground">{t.nip || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold', t.gender === 'L' ? 'bg-sky-100 text-sky-700' : 'bg-pink-100 text-pink-700')}>
                        {t.gender}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[150px] truncate text-slate-700">{t.position ?? '-'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-teal-700">{t.classrooms?.map((c) => c.name).join(', ') || '-'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[150px] truncate text-slate-700">{t.subject ?? '-'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', t.status === 'Aktif' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-mono text-xs text-slate-600">{t.phone ?? '-'}</p>
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(t)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-teal-50 hover:text-teal-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(t)}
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
            {teachers.map((t, i) => (
              <motion.button
                key={t.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                onClick={() => setDetail(t)}
                className="w-full rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-colors hover:bg-teal-50/40"
              >
                <div className="flex items-center gap-3">
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', avatarColor(t.name))}>
                    {getInitials(t.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{t.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {t.nip || '-'} · {t.position ?? '-'}
                      {t.classrooms?.length ? ` · Wali ${t.classrooms.map((c) => c.name).join(', ')}` : ''}
                    </p>
                  </div>
                  <span className={cn('inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', t.status === 'Aktif' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                    {t.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <Badge variant="secondary" className="max-w-[55%] truncate rounded-lg bg-teal-50 font-medium text-teal-700">
                    {t.subject || '—'}
                  </Badge>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{t.phone ?? ''}</span>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                Halaman <span className="font-semibold text-slate-700">{page}</span> dari {totalPages} ·{' '}
                {teachersQ.data?.total ?? 0} guru
              </p>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="h-8 rounded-lg border-border"
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-8 rounded-lg border-border"
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <UserRound className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Data Guru' : 'Tambah Guru Baru'}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nama Lengkap *" className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="cth. Sari Rahayu, S.Pd." className="h-10 rounded-xl" />
            </Field>
            <Field label="NIP (opsional)">
              <Input value={form.nip} onChange={(e) => setForm((f) => ({ ...f, nip: e.target.value }))} placeholder="cth. 198503152010012003" className="h-10 rounded-xl" />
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
            {canSetHomeroom && (
              <Field label="Wali Kelas (tanda tangan di rapor)" className="sm:col-span-2">
                {classes.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Belum ada rombel. Tambahkan di Buku Induk → Rombel.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {classes.map((c) => {
                      const on = form.classIds.includes(c.id)
                      const other = c.homeroomTeacher && c.homeroomTeacher.id !== editing?.id ? c.homeroomTeacher.name : null
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setForm((f) => ({ ...f, classIds: on ? f.classIds.filter((i) => i !== c.id) : [...f.classIds, c.id] }))
                          }
                          className={cn(
                            'rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors',
                            on ? 'border-teal-600 bg-teal-600 text-white' : 'border-border bg-background text-slate-700 hover:bg-teal-50'
                          )}
                        >
                          Kelas {c.name}
                          {other && (
                            <span className={cn('block text-[10px] font-normal', on ? 'text-white/85' : 'text-muted-foreground')}>
                              {on ? `menggantikan ${other}` : other}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </Field>
            )}
            <Field label="Jabatan">
              <Input value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))} placeholder="cth. Guru Kelas 6A" className="h-10 rounded-xl" />
            </Field>
            <Field label="Mata Pelajaran">
              <Input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="cth. Matematika" className="h-10 rounded-xl" />
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Aktif">Aktif</SelectItem>
                  <SelectItem value="Cuti">Cuti</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tahun Masuk">
              <Input type="number" value={form.joinYear} onChange={(e) => setForm((f) => ({ ...f, joinYear: e.target.value }))} placeholder="cth. 2015" className="h-10 rounded-xl" />
            </Field>
            <Field label="Tempat Lahir">
              <Input value={form.birthPlace} onChange={(e) => setForm((f) => ({ ...f, birthPlace: e.target.value }))} placeholder="cth. Bandung" className="h-10 rounded-xl" />
            </Field>
            <Field label="Tanggal Lahir">
              <Input type="date" value={form.birthDate} onChange={(e) => setForm((f) => ({ ...f, birthDate: e.target.value }))} className="h-10 rounded-xl" />
            </Field>
            <Field label="No. Telepon">
              <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="08xxxxxxxxxx" className="h-10 rounded-xl" />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="nama@sekolah.sch.id" className="h-10 rounded-xl" />
            </Field>
            <Field label="Alamat" className="sm:col-span-2">
              <Textarea value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="Alamat tempat tinggal" className="min-h-[72px] rounded-xl" />
            </Field>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving} className="h-10 gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Tambah Guru'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail sheet */}
      <Sheet open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto p-0 sm:max-w-md">
          <SheetHeader className="sr-only">
            <SheetTitle>Detail guru</SheetTitle>
          </SheetHeader>
          {detail && (
            <div className="flex h-full flex-col">
              <div className="relative bg-gradient-to-br from-teal-500 to-teal-600 p-5 pb-6 text-white">
                <HandwrittenText className="absolute right-4 top-4 hidden -rotate-2 text-sm text-white/85 sm:block">
                  guru luar biasa!
                </HandwrittenText>
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-lg font-bold backdrop-blur-sm">
                    {getInitials(detail.name)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold">{detail.name}</h2>
                    <p className="font-mono text-sm text-white/80">NIP {detail.nip || '-'}</p>
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-4 p-5">
                <div className="grid grid-cols-2 gap-3">
                  <InfoTile icon={UserRound} label="Jenis Kelamin" value={detail.gender === 'L' ? 'Laki-laki' : 'Perempuan'} />
                  <InfoTile icon={UserCheck} label="Status" value={detail.status} />
                  <InfoTile icon={Cake} label="Tempat, Tgl Lahir" value={detail.birthPlace || detail.birthDate ? `${detail.birthPlace ?? '-'}${detail.birthDate ? ', ' + formatDateID(detail.birthDate) : ''}` : '-'} />
                  <InfoTile icon={Phone} label="No. Telepon" value={detail.phone ?? '-'} />
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
                  <InfoTile icon={Briefcase} label="Jabatan" value={detail.position ?? '-'} />
                  <InfoTile icon={GraduationCap} label="Wali Kelas" value={detail.classrooms?.map((c) => c.name).join(', ') || '-'} />
                  <InfoTile icon={BookOpen} label="Mata Pelajaran" value={detail.subject ?? '-'} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <InfoTile icon={GraduationCap} label="Tahun Masuk" value={detail.joinYear ? String(detail.joinYear) : '-'} />
                  <InfoTile icon={Mail} label="Email" value={detail.email ?? '-'} />
                </div>
                <div className="rounded-xl border border-border/70 bg-card p-3.5">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Alamat</p>
                  <p className="flex items-start gap-1.5 text-sm text-slate-700">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {detail.address ?? '-'}
                  </p>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    onClick={() => {
                      openEdit(detail)
                      setDetail(null)
                    }}
                    className="h-10 flex-1 gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700"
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
        title="Hapus data guru?"
        desc={`Data guru ${confirmDelete?.name ?? ''} akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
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

function InfoTile({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3.5">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <Icon className="h-3 w-3" /> {label}
      </p>
      <p className="break-words text-sm font-medium text-slate-800">{value}</p>
    </div>
  )
}
