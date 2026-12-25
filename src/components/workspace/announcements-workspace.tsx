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
  Pin,
  PinOff,
  Megaphone,
  AlertCircle,
  Info,
  Bell,
  UserRound,
  RotateCcw,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { useDebounced } from '@/hooks/use-debounced'
import { timeAgo } from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { DataTransfer } from '@/components/shared/data-transfer'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

type Priority = 'normal' | 'penting' | 'info'

interface Announcement {
  id: number
  title: string
  content: string
  priority: Priority
  author: string
  pinned: boolean
  date: string
}

interface AnnouncementsResponse {
  data: Announcement[]
  total: number
}

const PRIORITY_CONFIG: Record<Priority, { label: string; badge: string }> = {
  penting: { label: 'Penting', badge: 'border border-rose-200 bg-rose-50 text-rose-700' },
  normal: { label: 'Normal', badge: 'border border-slate-200 bg-slate-100 text-slate-600' },
  info: { label: 'Info', badge: 'border border-sky-200 bg-sky-50 text-sky-700' },
}

const EMPTY_FORM = {
  title: '',
  content: '',
  author: '',
  priority: 'normal' as Priority,
  pinned: false,
}

type AnnouncementForm = typeof EMPTY_FORM

const cardVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function AnnouncementsWorkspace() {
  const queryClient = useQueryClient()
  const user = useAuthUI((s) => s.user)

  // filters
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [priorityFilter, setPriorityFilter] = useState('all')

  // ui state
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [form, setForm] = useState<AnnouncementForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Announcement | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})

  const announcementsQ = useQuery({
    queryKey: ['announcements', debouncedQ],
    queryFn: () => apiGet<AnnouncementsResponse>(`/announcements${qs({ q: debouncedQ })}`),
    placeholderData: (prev) => prev,
  })

  const all = announcementsQ.data?.data ?? []
  // priority filter is applied client-side so the stats stay global
  const announcements = all.filter((a) => priorityFilter === 'all' || a.priority === priorityFilter)

  /* ---- helpers ---- */
  function openCreate() {
    setEditing(null)
    setForm({ ...EMPTY_FORM, author: user?.name ?? '' })
    setFormOpen(true)
  }

  function openEdit(a: Announcement) {
    setEditing(a)
    setForm({
      title: a.title,
      content: a.content,
      author: a.author,
      priority: a.priority,
      pinned: a.pinned,
    })
    setFormOpen(true)
  }

  async function handleSave() {
    if (!form.title.trim() || !form.content.trim() || !form.author.trim()) {
      toast.error('Judul, isi, dan penulis wajib diisi')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await apiPatch(`/announcements/${editing.id}`, form)
        toast.success('Pengumuman diperbarui', { description: form.title })
      } else {
        await apiPost('/announcements', form)
        toast.success('Pengumuman dibuat', {
          description: `${form.title}${form.pinned ? ' — disematkan di atas' : ''}`,
        })
      }
      setFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  async function handleTogglePin(a: Announcement) {
    setBusyId(a.id)
    try {
      await apiPatch(`/announcements/${a.id}`, { pinned: !a.pinned })
      toast.success(!a.pinned ? 'Pengumuman disematkan di atas' : 'Sematan dilepas', {
        description: a.title,
      })
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah sematan')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await apiDelete(`/announcements/${confirmDelete.id}`)
      toast.success('Pengumuman dihapus', { description: confirmDelete.title })
      setConfirmDelete(null)
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  const stats = {
    total: announcementsQ.data?.total ?? 0,
    penting: all.filter((a) => a.priority === 'penting').length,
    info: all.filter((a) => a.priority === 'info').length,
    normal: all.filter((a) => a.priority === 'normal').length,
  }

  return (
    <div>
      <PageHeader moduleKey="announcements" subtitle="Sampaikan informasi penting ke warga sekolah">
        <DataTransfer entity="announcements" />
        <Button
          size="sm"
          onClick={openCreate}
          className="h-9 gap-1.5 rounded-xl bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-600/25 transition-all hover:-translate-y-0.5 hover:bg-fuchsia-700 hover:shadow-xl hover:shadow-fuchsia-600/30"
        >
          <Plus className="h-4 w-4" />
          Buat Pengumuman
        </Button>
      </PageHeader>

      {/* Stats */}
      <StatRow
        items={[
          { label: 'Total Pengumuman', value: stats.total, sub: 'terbit', icon: Megaphone, chip: 'bg-fuchsia-100 text-fuchsia-700' },
          { label: 'Penting', value: stats.penting, sub: 'perlu perhatian', icon: AlertCircle, chip: 'bg-rose-100 text-rose-700' },
          { label: 'Info', value: stats.info, sub: 'informasi umum', icon: Info, chip: 'bg-sky-100 text-sky-700' },
          { label: 'Normal', value: stats.normal, sub: 'rutin', icon: Bell, chip: 'bg-slate-100 text-slate-600' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, isi, atau penulis…"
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
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[160px]">
            <SelectValue placeholder="Semua Prioritas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Prioritas</SelectItem>
            <SelectItem value="penting">Penting</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="info">Info</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {announcementsQ.isError ? (
        <EmptyState
          icon={Megaphone}
          title="Gagal memuat pengumuman"
          desc="Periksa koneksi Anda lalu coba lagi."
          action={
            <Button
              onClick={() => announcementsQ.refetch()}
              className="gap-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700"
            >
              <RotateCcw className="h-4 w-4" /> Coba Lagi
            </Button>
          }
        />
      ) : announcementsQ.isLoading ? (
        <TableSkeleton rows={5} />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={debouncedQ ? `Tidak ada pengumuman yang cocok dengan "${debouncedQ}"` : 'Belum ada pengumuman'}
          desc={
            debouncedQ
              ? 'Coba kata kunci lain atau ubah filter prioritas.'
              : 'Buat pengumuman pertama untuk warga sekolah.'
          }
          action={
            !debouncedQ ? (
              <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700">
                <Plus className="h-4 w-4" /> Buat Pengumuman
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="mb-3 px-1">
            <HandwrittenText className="text-base text-fuchsia-700/70">
              papan pengumuman sekolah~
            </HandwrittenText>
          </p>
          <div className="space-y-3">
            {announcements.map((a, i) => {
              const isOpen = !!expanded[a.id]
              const isLong = a.content.length > 160
              const priority = PRIORITY_CONFIG[a.priority] ?? PRIORITY_CONFIG.normal
              return (
                <motion.article
                  key={a.id}
                  variants={cardVariants}
                  initial="hidden"
                  animate="show"
                  transition={{ delay: i * 0.04 }}
                  className={cn(
                    'rounded-2xl border p-5 shadow-sm transition-colors',
                    a.pinned
                      ? 'border-fuchsia-200 bg-fuchsia-50/30'
                      : 'border-border/80 bg-card hover:border-fuchsia-200/60'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {a.pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-100 px-2 py-0.5 text-[10px] font-semibold text-fuchsia-700">
                            <Pin className="h-3 w-3" /> Disematkan
                          </span>
                        )}
                        <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold', priority.badge)}>
                          {priority.label}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold leading-snug text-slate-900">
                        {a.title}
                      </h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        onClick={() => openEdit(a)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-fuchsia-50 hover:text-fuchsia-600 md:h-9 md:w-9"
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleTogglePin(a)}
                        disabled={busyId === a.id}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-fuchsia-50 hover:text-fuchsia-600 disabled:opacity-50 md:h-9 md:w-9"
                        title={a.pinned ? 'Lepas sematan' : 'Sematkan di atas'}
                      >
                        {busyId === a.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : a.pinned ? (
                          <PinOff className="h-4 w-4" />
                        ) : (
                          <Pin className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(a)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:h-9 md:w-9"
                        title="Hapus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p
                    className={cn(
                      'mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600',
                      !isOpen && 'line-clamp-3'
                    )}
                  >
                    {a.content}
                  </p>
                  {isLong && (
                    <button
                      onClick={() => setExpanded((m) => ({ ...m, [a.id]: !m[a.id] }))}
                      className="mt-1 py-1 text-xs font-semibold text-fuchsia-600 transition-colors hover:text-fuchsia-700"
                    >
                      {isOpen ? 'Tutup' : 'Baca selengkapnya'}
                    </button>
                  )}

                  <footer className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-slate-500">
                      <UserRound className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate font-medium text-slate-600">{a.author}</span>
                    <span>·</span>
                    <span className="shrink-0">{timeAgo(a.date)}</span>
                  </footer>
                </motion.article>
              )
            })}
          </div>
        </>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-100 text-fuchsia-700">
                <Megaphone className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Pengumuman' : 'Buat Pengumuman'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="Judul *">
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="cth. Jadwal Ujian Akhir Semester"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Isi Pengumuman *">
              <Textarea
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                placeholder="Tulis isi pengumuman di sini…"
                className="min-h-32 rounded-xl"
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Penulis *">
                <Input
                  value={form.author}
                  onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                  placeholder="cth. Kepala Sekolah"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Prioritas">
                <Select
                  value={form.priority}
                  onValueChange={(v) => setForm((f) => ({ ...f, priority: v as Priority }))}
                >
                  <SelectTrigger className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="penting">Penting</SelectItem>
                    <SelectItem value="info">Info</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/40 px-4 py-3">
              <div>
                <Label htmlFor="pinned-switch" className="text-sm font-medium text-slate-700">
                  Sematkan di atas
                </Label>
                <p className="text-xs text-muted-foreground">Pengumuman tampil paling atas di feed</p>
              </div>
              <Switch
                id="pinned-switch"
                checked={form.pinned}
                onCheckedChange={(v) => setForm((f) => ({ ...f, pinned: v }))}
                className="data-[state=checked]:bg-fuchsia-600"
              />
            </div>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving} className="h-10 gap-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Terbitkan'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title="Hapus pengumuman?"
        desc={`Pengumuman "${confirmDelete?.title ?? ''}" akan dihapus permanen dan tidak dapat dikembalikan.`}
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
