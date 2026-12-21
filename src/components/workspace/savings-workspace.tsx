'use client'

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  PiggyBank,
  Search,
  X,
  Download,
  Loader2,
  Trash2,
  Users,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiDelete, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import {
  avatarColor,
  downloadCSV,
  formatDateID,
  formatDateIDShort,
  formatRupiah,
  getInitials,
  toISODate,
} from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

type SavingsType = 'setor' | 'tarik'

interface SavingsTx {
  id: number
  type: SavingsType
  amount: number
  note: string | null
  date: string
}

interface SaverStudent {
  studentId: number
  name: string
  nis: string
  gender: string
  className: string
  balance: number
  lastTransaction: string | null
  transactionCount: number
  transactions: SavingsTx[]
}

interface SavingsResponse {
  data: SaverStudent[]
  summary: { totalBalance: number; totalSavers: number; todayTx: number }
}

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

const QUICK_AMOUNTS = [5000, 10000, 25000, 50000]

const EMPTY_TX_FORM = {
  type: 'setor' as SavingsType,
  amount: '',
  note: '',
  date: toISODate(),
}

type TxForm = typeof EMPTY_TX_FORM

const cardVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' as const } },
}

/* ---------------- workspace ---------------- */

export function SavingsWorkspace() {
  const queryClient = useQueryClient()

  // filters
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [classFilter, setClassFilter] = useState('all')

  // ui state
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [txForm, setTxForm] = useState<TxForm>(EMPTY_TX_FORM)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<{ tx: SavingsTx; studentName: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const params = qs({ q: debouncedQ, classId: classFilter })
  const savingsQ = useQuery({
    queryKey: ['savings', debouncedQ, classFilter],
    queryFn: () => apiGet<SavingsResponse>(`/savings${params}`),
    placeholderData: (prev) => prev,
  })
  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })

  const savers = savingsQ.data?.data ?? []
  const summary = savingsQ.data?.summary

  // keep sheet data fresh — always derive from the latest query result
  const selected = useMemo(
    () => savers.find((s) => s.studentId === selectedId) ?? null,
    [savers, selectedId]
  )

  /* ---- mutations ---- */
  async function handleNewTx() {
    if (!selected) return
    const amount = Number(txForm.amount)
    if (!amount || amount <= 0) {
      toast.error('Jumlah harus lebih dari 0')
      return
    }
    if (txForm.type === 'tarik' && amount > selected.balance) {
      toast.error('Saldo tidak cukup untuk penarikan ini')
      return
    }
    setSaving(true)
    try {
      await apiPost('/savings', {
        studentId: selected.studentId,
        type: txForm.type,
        amount,
        note: txForm.note,
        date: txForm.date,
      })
      toast.success(
        txForm.type === 'setor' ? 'Setoran berhasil dicatat' : 'Penarikan berhasil dicatat',
        { description: `${formatRupiah(amount)} — ${selected.name}` }
      )
      setTxForm((f) => ({ ...f, amount: '', note: '' }))
      queryClient.invalidateQueries({ queryKey: ['savings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan transaksi')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteTx() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await apiDelete(`/savings/${confirmDelete.tx.id}`)
      toast.success('Transaksi dihapus', {
        description: `Saldo ${confirmDelete.studentName} menyesuaikan`,
      })
      setConfirmDelete(null)
      queryClient.invalidateQueries({ queryKey: ['savings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus transaksi')
    } finally {
      setDeleting(false)
    }
  }

  function handleExport() {
    if (!savers.length) {
      toast.info('Tidak ada data untuk diekspor')
      return
    }
    downloadCSV(
      `tabungan-${new Date().toISOString().slice(0, 10)}.csv`,
      ['NIS', 'Nama', 'Kelas', 'Saldo', 'Jumlah Transaksi', 'Transaksi Terakhir'],
      savers.map((s) => [
        s.nis, s.name, s.className, s.balance, s.transactionCount,
        s.lastTransaction ?? '-',
      ])
    )
    toast.success('File CSV berhasil diunduh!')
  }

  return (
    <div>
      <PageHeader moduleKey="savings" subtitle="Kelola tabungan siswa — setor, tarik, dan riwayat">
        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          className="h-9 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Ekspor CSV</span>
        </Button>
      </PageHeader>

      {/* Stats */}
      <StatRow
        className="lg:grid-cols-3"
        items={[
          { label: 'Total Saldo', value: formatRupiah(summary?.totalBalance ?? 0), sub: 'seluruh siswa', icon: PiggyBank, chip: 'bg-amber-100 text-amber-700' },
          { label: 'Jumlah Penabung', value: summary?.totalSavers ?? 0, sub: 'siswa bersaldo', icon: Users, chip: 'bg-emerald-100 text-emerald-700' },
          { label: 'Transaksi Hari Ini', value: summary?.todayTx ?? 0, sub: 'setor & tarik', icon: ArrowLeftRight, chip: 'bg-sky-100 text-sky-700' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama atau NIS siswa…"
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
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[160px]">
            <SelectValue placeholder="Semua Kelas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kelas</SelectItem>
            {classesQ.data?.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                Kelas {c.name} ({c.studentCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {savingsQ.isLoading ? (
        <TableSkeleton rows={4} />
      ) : savers.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title={debouncedQ ? `Tidak ada siswa yang cocok dengan "${debouncedQ}"` : 'Belum ada siswa penabung'}
          desc={debouncedQ ? 'Coba kata kunci lain atau ubah filter kelas.' : 'Buka detail siswa untuk mencatat setoran pertama.'}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {savers.map((s, i) => (
            <motion.button
              key={s.studentId}
              variants={cardVariants}
              initial="hidden"
              animate="show"
              transition={{ delay: i * 0.025 }}
              onClick={() => setSelectedId(s.studentId)}
              className="rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', avatarColor(s.name))}>
                  {getInitials(s.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-800">{s.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {s.nis} · {s.className}
                  </p>
                </div>
              </div>
              <div className="mt-3 border-t border-border/60 pt-3">
                <p className="text-[11px] font-medium text-muted-foreground">Saldo tabungan</p>
                <p className="mt-0.5 text-lg font-bold tracking-tight text-slate-900">
                  {formatRupiah(s.balance)}
                </p>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{s.lastTransaction ? `Terakhir: ${formatDateIDShort(s.lastTransaction)}` : 'Belum ada transaksi'}</span>
                <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                  {s.transactionCount} trx
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* Detail sheet */}
      <Sheet open={!!selectedId} onOpenChange={(v) => !v && setSelectedId(null)}>
        <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto p-0 sm:max-w-md">
          <SheetHeader className="sr-only">
            <SheetTitle>Detail tabungan siswa</SheetTitle>
          </SheetHeader>
          {selected && (
            <div className="flex h-full flex-col">
              <div className="bg-gradient-to-br from-amber-500 to-amber-600 p-5 pb-6 text-white">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-lg font-bold backdrop-blur-sm">
                    {getInitials(selected.name)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold">{selected.name}</h2>
                    <p className="text-sm text-white/80">
                      NIS {selected.nis} · Kelas {selected.className}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-5 p-5">
                {/* big saldo */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
                  <p className="text-xs font-medium text-amber-700">Saldo Tabungan</p>
                  <p className="mt-1 text-3xl font-bold tracking-tight text-amber-900">
                    {formatRupiah(selected.balance)}
                  </p>
                  <HandwrittenText className="text-sm text-amber-700/80">
                    sedikit demi sedikit jadi bukit!
                  </HandwrittenText>
                </div>

                {/* new transaction form */}
                <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                  <p className="mb-3 text-sm font-semibold text-slate-800">Transaksi Baru</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTxForm((f) => ({ ...f, type: 'setor' }))}
                      className={cn(
                        'flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-all',
                        txForm.type === 'setor'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                      )}
                    >
                      <ArrowDownLeft className="h-4 w-4" /> Setor
                    </button>
                    <button
                      type="button"
                      onClick={() => setTxForm((f) => ({ ...f, type: 'tarik' }))}
                      className={cn(
                        'flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-all',
                        txForm.type === 'tarik'
                          ? 'border-rose-500 bg-rose-50 text-rose-700 shadow-sm'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                      )}
                    >
                      <ArrowUpRight className="h-4 w-4" /> Tarik
                    </button>
                  </div>
                  <div className="mt-3 space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-600">Jumlah *</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_AMOUNTS.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setTxForm((f) => ({ ...f, amount: String(v) }))}
                            className={cn(
                              'h-9 rounded-lg border px-3 text-xs font-semibold transition-colors',
                              txForm.amount === String(v)
                                ? 'border-amber-500 bg-amber-100 text-amber-800'
                                : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                            )}
                          >
                            {v / 1000}rb
                          </button>
                        ))}
                      </div>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={txForm.amount}
                        onChange={(e) => setTxForm((f) => ({ ...f, amount: e.target.value }))}
                        placeholder="cth. 25000"
                        className="h-10 rounded-xl"
                      />
                      {txForm.amount ? (
                        <p className="text-[11px] font-medium text-amber-700">≈ {formatRupiah(Number(txForm.amount))}</p>
                      ) : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-600">Keterangan</Label>
                      <Input
                        value={txForm.note}
                        onChange={(e) => setTxForm((f) => ({ ...f, note: e.target.value }))}
                        placeholder={txForm.type === 'setor' ? 'cth. Tabungan mingguan' : 'cth. Beli buku tulis'}
                        className="h-10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-600">Tanggal</Label>
                      <Input
                        type="date"
                        value={txForm.date}
                        onChange={(e) => setTxForm((f) => ({ ...f, date: e.target.value }))}
                        className="h-10 rounded-xl"
                      />
                    </div>
                    <Button
                      onClick={handleNewTx}
                      disabled={saving}
                      className="h-10 w-full gap-1.5 rounded-xl bg-amber-600 text-white shadow-lg shadow-amber-600/20 hover:bg-amber-700"
                    >
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      Catat Transaksi
                    </Button>
                  </div>
                </div>

                {/* transaction history */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-800">Riwayat Transaksi</p>
                    <Badge variant="secondary" className="rounded-lg bg-amber-50 text-xs font-medium text-amber-700">
                      {selected.transactionCount} transaksi
                    </Badge>
                  </div>
                  {selected.transactions.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border bg-card/60 p-4 text-center text-xs text-muted-foreground">
                      Belum ada transaksi tercatat.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selected.transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3"
                        >
                          <span
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                              tx.type === 'setor' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            )}
                          >
                            {tx.type === 'setor' ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-800">
                              {tx.note || (tx.type === 'setor' ? 'Setoran' : 'Penarikan')}
                            </p>
                            <p className="text-xs text-muted-foreground">{formatDateID(tx.date)}</p>
                          </div>
                          <span
                            className={cn(
                              'shrink-0 text-sm font-semibold tabular-nums',
                              tx.type === 'setor' ? 'text-emerald-600' : 'text-rose-600'
                            )}
                          >
                            {tx.type === 'setor' ? '+' : '−'}{formatRupiah(tx.amount)}
                          </span>
                          <button
                            onClick={() => setConfirmDelete({ tx, studentName: selected.name })}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus transaksi"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title="Hapus transaksi?"
        desc={`Transaksi ${
          confirmDelete?.tx.type === 'setor' ? 'setoran' : 'penarikan'
        } sebesar ${formatRupiah(confirmDelete?.tx.amount ?? 0)} akan dihapus dan saldo menyesuaikan. Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={handleDeleteTx}
      />
    </div>
  )
}
