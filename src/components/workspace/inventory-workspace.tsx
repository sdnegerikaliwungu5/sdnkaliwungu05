'use client'

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Download,
  Loader2,
  X,
  Package,
  BadgeCheck,
  Wrench,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { downloadCSV } from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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

/* ---------------- types & api ---------------- */

interface InventoryItem {
  id: number
  name: string
  category: string
  condition: string
  quantity: number
  room: string
}

interface InventoryResponse {
  data: InventoryItem[]
  total: number
  summary: {
    totalItems: number
    good: number
    lightDamage: number
    heavyDamage: number
  }
}

/* ---------------- constants ---------------- */

const CATEGORIES = ['Elektronik', 'Mebeler', 'Alat Tulis', 'Olahraga', 'Laboratorium', 'Lainnya']

const CONDITIONS = ['Baik', 'Rusak Ringan', 'Rusak Berat']

const CATEGORY_STYLE: Record<string, string> = {
  'Elektronik': 'bg-blue-50 text-blue-700',
  'Mebeler': 'bg-amber-50 text-amber-700',
  'Alat Tulis': 'bg-violet-50 text-violet-700',
  'Olahraga': 'bg-green-50 text-green-700',
  'Laboratorium': 'bg-cyan-50 text-cyan-700',
  'Lainnya': 'bg-slate-100 text-slate-600',
}

const CONDITION_STYLE: Record<string, string> = {
  'Baik': 'bg-emerald-50 text-emerald-700',
  'Rusak Ringan': 'bg-amber-50 text-amber-700',
  'Rusak Berat': 'bg-rose-50 text-rose-700',
}

const EMPTY_FORM = {
  name: '',
  category: 'Elektronik',
  condition: 'Baik',
  quantity: '1',
  room: '',
}

type ItemForm = typeof EMPTY_FORM

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function InventoryWorkspace() {
  const queryClient = useQueryClient()

  // filters
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [conditionFilter, setConditionFilter] = useState('all')

  // form
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<InventoryItem | null>(null)
  const [form, setForm] = useState<ItemForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [confirmDelete, setConfirmDelete] = useState<InventoryItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  /* ---- queries ---- */
  const itemsQ = useQuery({
    queryKey: ['inventory', debouncedQ, categoryFilter, conditionFilter],
    queryFn: () =>
      apiGet<InventoryResponse>(`/inventory${qs({ q: debouncedQ, category: categoryFilter, condition: conditionFilter })}`),
  })

  const items = useMemo(() => itemsQ.data?.data ?? [], [itemsQ.data])
  const summary = itemsQ.data?.summary

  /* ---- form helpers ---- */
  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormOpen(true)
  }

  function openEdit(item: InventoryItem) {
    setEditing(item)
    setForm({
      name: item.name,
      category: item.category,
      condition: item.condition,
      quantity: String(item.quantity),
      room: item.room,
    })
    setFormOpen(true)
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error('Nama barang wajib diisi')
      return
    }
    if (!form.quantity || Number(form.quantity) < 1) {
      toast.error('Jumlah minimal 1')
      return
    }
    setSaving(true)
    try {
      const payload = { ...form, quantity: Number(form.quantity) }
      if (editing) {
        await apiPatch(`/inventory/${editing.id}`, payload)
        toast.success('Data barang diperbarui', { description: form.name })
      } else {
        await apiPost('/inventory', payload)
        toast.success('Barang baru ditambahkan', { description: `${form.name} — ${form.room || 'ruangan belum diisi'}` })
      }
      setFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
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
      await apiDelete(`/inventory/${confirmDelete.id}`)
      toast.success('Barang dihapus', { description: confirmDelete.name })
      setConfirmDelete(null)
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  function handleExport() {
    if (!items.length) {
      toast.info('Tidak ada data untuk diekspor')
      return
    }
    downloadCSV(
      `inventaris-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Nama Barang', 'Kategori', 'Kondisi', 'Jumlah', 'Ruangan'],
      items.map((it) => [it.name, it.category, it.condition, it.quantity, it.room])
    )
    toast.success('File CSV berhasil diunduh!')
  }

  /* ---------------- render ---------------- */

  return (
    <div>
      <PageHeader moduleKey="inventory" subtitle="Pantau barang dan aset sarana prasarana sekolah">
        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          className="h-9 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Ekspor CSV</span>
        </Button>
        <Button
          size="sm"
          onClick={openCreate}
          className="h-9 gap-1.5 rounded-xl bg-orange-600 text-white shadow-lg shadow-orange-600/20 transition-all hover:-translate-y-0.5 hover:bg-orange-700 hover:shadow-xl hover:shadow-orange-600/25"
        >
          <Plus className="h-4 w-4" />
          Tambah Barang
        </Button>
      </PageHeader>

      {/* Stats */}
      <StatRow
        items={[
          { label: 'Total Unit Barang', value: summary?.totalItems ?? '…', sub: `${itemsQ.data?.total ?? 0} jenis barang`, icon: Package, chip: 'bg-orange-100 text-orange-700' },
          { label: 'Kondisi Baik', value: summary?.good ?? '…', sub: 'siap dipakai', icon: BadgeCheck, chip: 'bg-emerald-100 text-emerald-700' },
          { label: 'Rusak Ringan', value: summary?.lightDamage ?? '…', sub: 'perlu perbaikan', icon: Wrench, chip: 'bg-amber-100 text-amber-700' },
          { label: 'Rusak Berat', value: summary?.heavyDamage ?? '…', sub: 'usulkan penggantian', icon: AlertTriangle, chip: 'bg-rose-100 text-rose-700' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama barang atau ruangan…"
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
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[170px]">
            <SelectValue placeholder="Semua Kategori" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kategori</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={conditionFilter} onValueChange={setConditionFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[160px]">
            <SelectValue placeholder="Semua Kondisi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kondisi</SelectItem>
            {CONDITIONS.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {itemsQ.isError ? (
        <EmptyState
          icon={Package}
          title="Gagal memuat data inventaris"
          desc="Periksa koneksi Anda lalu coba lagi."
          action={
            <Button
              onClick={() => itemsQ.refetch()}
              className="gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700"
            >
              <RotateCcw className="h-4 w-4" /> Coba Lagi
            </Button>
          }
        />
      ) : itemsQ.isLoading ? (
        <TableSkeleton rows={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Package}
          title={debouncedQ ? `Tidak ada barang yang cocok dengan "${debouncedQ}"` : 'Belum ada data inventaris'}
          desc={debouncedQ ? 'Coba kata kunci lain atau ubah filter kategori dan kondisi.' : 'Mulai dengan mencatat barang pertama milik sekolah.'}
          action={
            !debouncedQ ? (
              <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700">
                <Plus className="h-4 w-4" /> Tambah Barang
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
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kategori</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kondisi</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Jumlah</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {items.map((it, i) => (
                  <motion.tr
                    key={it.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="transition-colors hover:bg-orange-50/40"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', CATEGORY_STYLE[it.category] ?? 'bg-slate-100 text-slate-600')}>
                          <Package className="h-4.5 w-4.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-[240px] truncate font-semibold text-slate-800">{it.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{it.room || 'Ruangan belum diisi'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', CATEGORY_STYLE[it.category] ?? 'bg-slate-100 text-slate-600')}>
                        {it.category}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold', CONDITION_STYLE[it.condition] ?? 'bg-slate-100 text-slate-600')}>
                        {it.condition === 'Rusak Berat' && <AlertTriangle className="h-3 w-3" />}
                        {it.condition}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-semibold tabular-nums text-slate-700">{it.quantity}</span>
                      <span className="text-xs text-muted-foreground"> unit</span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(it)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-orange-50 hover:text-orange-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(it)}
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
            {items.map((it, i) => (
              <motion.div
                key={it.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">{it.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{it.room || 'Ruangan belum diisi'}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                    {it.quantity} unit
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', CATEGORY_STYLE[it.category] ?? 'bg-slate-100 text-slate-600')}>
                    {it.category}
                  </span>
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', CONDITION_STYLE[it.condition] ?? 'bg-slate-100 text-slate-600')}>
                    {it.condition}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3">
                  <span className="flex-1" />
                  <button
                    onClick={() => openEdit(it)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-600"
                    aria-label="Edit barang"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setConfirmDelete(it)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Hapus barang"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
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
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                <Package className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Data Barang' : 'Tambah Barang Baru'}
              <HandwrittenText className="hidden text-sm text-orange-400 -rotate-1 sm:inline">catat teliti ya~</HandwrittenText>
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nama Barang *" className="sm:col-span-2">
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="cth. Proyektor Epson EB-X500"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Kategori">
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Kondisi">
              <Select value={form.condition} onValueChange={(v) => setForm((f) => ({ ...f, condition: v }))}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Jumlah *">
              <Input
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Ruangan / Lokasi">
              <Input
                value={form.room}
                onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
                placeholder="cth. Aula / Ruang Guru"
                className="h-10 rounded-xl"
              />
            </Field>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving} className="h-10 gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Tambah Barang'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title="Hapus barang ini?"
        desc={`Data "${confirmDelete?.name ?? ''}" akan dihapus dari inventaris sekolah. Tindakan ini tidak dapat dibatalkan.`}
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
