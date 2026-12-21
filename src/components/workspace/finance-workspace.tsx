'use client'

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Plus,
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  Download,
  Loader2,
  Receipt,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import {
  formatRupiah,
  formatRupiahCompact,
  formatDateIDShort,
  toISODate,
  downloadCSV,
} from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & constants ---------------- */

type TxType = 'income' | 'expense'

interface Tx {
  id: number
  type: TxType
  description: string
  category: string
  amount: number
  date: string
}

interface FinanceResponse {
  data: Tx[]
  summary: { income: number; expense: number; balance: number; count: number }
  series: { month: string; income: number; expense: number }[]
}

const CATEGORIES = ['SPP', 'Dana BOS', 'Komite', 'Gaji', 'ATK', 'Pemeliharaan', 'Kegiatan', 'Sarana', 'Lainnya']

const CATEGORY_COLORS: Record<string, string> = {
  'SPP': 'bg-emerald-50 text-emerald-700',
  'Dana BOS': 'bg-green-50 text-green-700',
  'Komite': 'bg-teal-50 text-teal-700',
  'Gaji': 'bg-red-50 text-red-700',
  'ATK': 'bg-orange-50 text-orange-700',
  'Pemeliharaan': 'bg-amber-50 text-amber-700',
  'Kegiatan': 'bg-cyan-50 text-cyan-700',
  'Sarana': 'bg-violet-50 text-violet-700',
  'Lainnya': 'bg-slate-100 text-slate-600',
}

const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function categoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS['Lainnya']
}

function monthLabel(month: string): string {
  const d = new Date(`${month}-01`)
  if (isNaN(d.getTime())) return month
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`
}

const EMPTY_FORM = {
  type: 'income' as TxType,
  description: '',
  category: 'SPP',
  amount: '',
  date: toISODate(),
}

type TxForm = typeof EMPTY_FORM

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function FinanceWorkspace() {
  const queryClient = useQueryClient()

  // filters
  const [month, setMonth] = useState(() => toISODate().slice(0, 7))
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // ui state
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Tx | null>(null)
  const [form, setForm] = useState<TxForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Tx | null>(null)
  const [deleting, setDeleting] = useState(false)

  const params = qs({ month, type: typeFilter, category: categoryFilter })
  const financeQ = useQuery({
    queryKey: ['finance', month, typeFilter, categoryFilter],
    queryFn: () => apiGet<FinanceResponse>(`/finance${params}`),
    placeholderData: (prev) => prev,
  })

  const txs = financeQ.data?.data ?? []
  const summary = financeQ.data?.summary
  const series = financeQ.data?.series ?? []

  const year = month ? month.slice(0, 4) : String(new Date().getFullYear())

  /* ---- form helpers ---- */
  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormOpen(true)
  }

  function openEdit(t: Tx) {
    setEditing(t)
    setForm({
      type: t.type,
      description: t.description,
      category: t.category,
      amount: String(t.amount),
      date: t.date,
    })
    setFormOpen(true)
  }

  async function handleSave() {
    const amount = Number(form.amount)
    if (!form.description.trim()) {
      toast.error('Keterangan transaksi wajib diisi')
      return
    }
    if (!amount || amount <= 0) {
      toast.error('Jumlah harus lebih dari 0')
      return
    }
    setSaving(true)
    try {
      const payload = {
        type: form.type,
        description: form.description.trim(),
        category: form.category,
        amount,
        date: form.date,
      }
      if (editing) {
        await apiPatch(`/finance/${editing.id}`, payload)
        toast.success('Transaksi diperbarui', { description: form.description })
      } else {
        await apiPost('/finance', payload)
        toast.success(
          form.type === 'income' ? 'Pemasukan dicatat' : 'Pengeluaran dicatat',
          { description: `${formatRupiah(amount)} — ${form.description}` }
        )
      }
      setFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['finance'] })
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
      await apiDelete(`/finance/${confirmDelete.id}`)
      toast.success('Transaksi dihapus', { description: confirmDelete.description })
      setConfirmDelete(null)
      queryClient.invalidateQueries({ queryKey: ['finance'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  function handleExport() {
    if (!txs.length) {
      toast.info('Tidak ada transaksi untuk diekspor')
      return
    }
    downloadCSV(
      `keuangan-${month}.csv`,
      ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Jumlah'],
      txs.map((t) => [
        t.date,
        t.type === 'income' ? 'Masuk' : 'Keluar',
        t.category,
        t.description,
        t.amount,
      ])
    )
    toast.success('File CSV berhasil diunduh!')
  }

  const chartData = useMemo(() => series, [series])

  return (
    <div>
      <PageHeader moduleKey="finance" subtitle="Pantau arus kas dan catat transaksi sekolah">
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
          className="h-9 gap-1.5 rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 transition-all hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-xl hover:shadow-emerald-600/30"
        >
          <Plus className="h-4 w-4" />
          Transaksi
        </Button>
      </PageHeader>

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <Tabs value={typeFilter} onValueChange={setTypeFilter}>
          <TabsList className="h-10 w-full rounded-xl sm:w-auto">
            <TabsTrigger value="all" className="rounded-lg px-4 text-xs sm:text-sm">Semua</TabsTrigger>
            <TabsTrigger value="income" className="rounded-lg px-4 text-xs sm:text-sm">Masuk</TabsTrigger>
            <TabsTrigger value="expense" className="rounded-lg px-4 text-xs sm:text-sm">Keluar</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value || toISODate().slice(0, 7))}
          className="h-10 w-full rounded-xl border-border bg-background lg:ml-auto lg:w-[170px]"
        />
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[170px]">
            <SelectValue placeholder="Semua Kategori" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kategori</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Stats */}
      <StatRow
        items={[
          { label: 'Pemasukan', value: formatRupiah(summary?.income ?? 0), sub: monthLabel(month), icon: TrendingUp, chip: 'bg-emerald-100 text-emerald-700' },
          { label: 'Pengeluaran', value: formatRupiah(summary?.expense ?? 0), sub: monthLabel(month), icon: TrendingDown, chip: 'bg-rose-100 text-rose-700' },
          { label: 'Saldo', value: formatRupiah(summary?.balance ?? 0), sub: 'masuk − keluar', icon: Wallet, chip: 'bg-emerald-100 text-emerald-700' },
          { label: 'Jumlah Transaksi', value: summary?.count ?? 0, sub: 'sesuai filter', icon: Receipt, chip: 'bg-slate-100 text-slate-600' },
        ]}
      />

      {/* Chart */}
      <div className="mb-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Arus Kas {year}</h2>
            <p className="text-xs text-muted-foreground">Pemasukan vs pengeluaran per bulan</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Masuk
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              Keluar
            </span>
          </div>
        </div>
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={3}>
              <CartesianGrid vertical={false} stroke="#eef1f6" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
                width={72}
                tickFormatter={(v: number) => formatRupiahCompact(v)}
              />
              <Tooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip />} />
              <Bar dataKey="income" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={16} />
              <Bar dataKey="expense" fill="#F43F5E" radius={[4, 4, 0, 0]} maxBarSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-right">
          <HandwrittenText className="-rotate-1 text-sm text-emerald-600/90">
            keuangan sehat, sekolah kuat!
          </HandwrittenText>
        </p>
      </div>

      {/* Transaction list */}
      {financeQ.isLoading ? (
        <TableSkeleton rows={6} />
      ) : txs.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={`Belum ada transaksi pada ${monthLabel(month)}`}
          desc="Tambahkan transaksi pertama untuk bulan ini atau pilih bulan lain."
          action={
            <Button onClick={openCreate} className="gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4" /> Tambah Transaksi
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Keterangan</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kategori</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Jumlah</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {txs.map((t, i) => (
                  <motion.tr
                    key={t.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="transition-colors hover:bg-emerald-50/40"
                  >
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {formatDateIDShort(t.date)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                            t.type === 'income' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                          )}
                        >
                          {t.type === 'income' ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                        </span>
                        <p className="max-w-[280px] truncate font-medium text-slate-800">{t.description}</p>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold', categoryColor(t.category))}>
                        {t.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className={cn('font-semibold tabular-nums', t.type === 'income' ? 'text-emerald-600' : 'text-rose-600')}>
                        {t.type === 'income' ? '+' : '−'}{formatRupiah(t.amount)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(t)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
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
            {txs.map((t, i) => (
              <motion.div
                key={t.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                      t.type === 'income' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                    )}
                  >
                    {t.type === 'income' ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-slate-800">{t.description}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{formatDateIDShort(t.date)}</p>
                  </div>
                  <span className={cn('shrink-0 text-sm font-bold tabular-nums', t.type === 'income' ? 'text-emerald-600' : 'text-rose-600')}>
                    {t.type === 'income' ? '+' : '−'}{formatRupiah(t.amount)}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold', categoryColor(t.category))}>
                    {t.category}
                  </span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEdit(t)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(t)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-md overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Wallet className="h-4.5 w-4.5" />
              </span>
              {editing ? 'Edit Transaksi' : 'Transaksi Baru'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* type toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, type: 'income' }))}
                className={cn(
                  'flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-all',
                  form.type === 'income'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                )}
              >
                <ArrowDownLeft className="h-4 w-4" /> Pemasukan
              </button>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, type: 'expense' }))}
                className={cn(
                  'flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-all',
                  form.type === 'expense'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 shadow-sm'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                )}
              >
                <ArrowUpRight className="h-4 w-4" /> Pengeluaran
              </button>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Keterangan *</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder={form.type === 'income' ? 'cth. SPP Bulan November' : 'cth. Beli ATK kantor'}
                className="h-10 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">Kategori</Label>
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">Jumlah *</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  placeholder="cth. 500000"
                  className="h-10 rounded-xl"
                />
                {form.amount ? (
                  <p className="text-[11px] font-medium text-emerald-700">≈ {formatRupiah(Number(form.amount))}</p>
                ) : null}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Tanggal</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="h-10 rounded-xl"
              />
            </div>
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setFormOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className={cn(
                'h-10 gap-1.5 rounded-xl text-white hover:shadow-lg',
                form.type === 'income' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              )}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Catat Transaksi'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title="Hapus transaksi?"
        desc={`Transaksi "${confirmDelete?.description ?? ''}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}

/* ---------------- small local components ---------------- */

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { dataKey?: string | number; value?: number }[]
  label?: string | number
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-semibold text-slate-700">{label}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-1.5 text-slate-600">
          <span className={cn('h-2 w-2 rounded-full', p.dataKey === 'income' ? 'bg-emerald-500' : 'bg-rose-500')} />
          {p.dataKey === 'income' ? 'Masuk' : 'Keluar'}:{' '}
          <span className="font-semibold">{formatRupiah(p.value ?? 0)}</span>
        </p>
      ))}
    </div>
  )
}
