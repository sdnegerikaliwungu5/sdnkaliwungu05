'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, MoreVertical } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { apiDelete, apiGet } from '@/lib/api'
import { formatDateIDShort } from '@/lib/format'
import type { StatPoint } from '@/lib/library/stats'
import { VisitArchive, type ArchiveSummary } from '@/components/library/visit-archive'
import { VisitDialog } from '@/components/library/visit-form'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface Visit {
  id: number
  date: string
  time: string
  kind: string
  name: string
  detail: string | null
  count: number
  purpose: string | null
}

const RANGES = [
  { value: 7, label: '7 hari' },
  { value: 30, label: '30 hari' },
  { value: 365, label: '12 bulan' },
]

export function StatsPanel() {
  const queryClient = useQueryClient()
  const [range, setRange] = useState(30)
  const [formOpen, setFormOpen] = useState(false)
  const [removing, setRemoving] = useState<Visit | null>(null)
  const [deleting, setDeleting] = useState(false)
  const statsQ = useQuery({
    queryKey: ['library-stats', range],
    queryFn: () => apiGet<{ points: StatPoint[] }>(`/library/stats?range=${range}`),
    refetchOnMount: 'always',
  })
  const visitsQ = useQuery({
    queryKey: ['library-visits'],
    queryFn: () => apiGet<{ data: Visit[]; today: number; archives: ArchiveSummary[] }>('/library/visits'),
  })
  const points = statsQ.data?.points ?? []

  async function remove() {
    if (!removing) return
    setDeleting(true)
    try {
      await apiDelete(`/library/visits/${removing.id}`)
      for (const key of ['library-visits', 'library-stats']) queryClient.invalidateQueries({ queryKey: [key] })
      setRemoving(null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl bg-muted/70 p-1" role="group" aria-label="Rentang waktu">
          {RANGES.map((r) => (
            <button key={r.value} aria-pressed={range === r.value} onClick={() => setRange(r.value)} className={cn('h-8 rounded-lg px-3 text-sm font-medium', range === r.value ? 'bg-indigo-600 text-white' : 'text-slate-600')}>
              {r.label}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)} className="ml-auto h-9 gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> Catat Kunjungan
        </Button>
      </div>

      {statsQ.isError ? (
        <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">Gagal memuat grafik.</p>
      ) : (
        <>
          {/* dua grafik terpisah: jumlah kunjungan jauh lebih besar daripada peminjaman */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Curve title="Peminjaman" unit="buku" field="loans" color="#4F46E5" points={points} />
            <Curve title="Kunjungan" unit="orang" field="visitors" color="#0D9488" points={points} />
          </div>
          <details className="rounded-2xl border border-border/70 bg-card p-4 text-sm">
            <summary className="cursor-pointer font-medium text-slate-700">Lihat angka</summary>
            <table className="mt-3 w-full tabular-nums">
              <thead>
                <tr className="text-left text-xs text-muted-foreground"><th>Waktu</th><th>Peminjaman</th><th>Pengunjung</th></tr>
              </thead>
              <tbody>
                {points.filter((p) => p.loans || p.visitors).map((p) => (
                  <tr key={p.key} className="border-t border-border/60"><td className="py-1">{p.label}</td><td>{p.loans}</td><td>{p.visitors}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}

      <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
        <p className="text-sm font-semibold text-slate-800">
          Kunjungan terakhir <span className="font-normal text-muted-foreground">· hari ini {visitsQ.data?.today ?? 0} orang</span>
        </p>
        {!visitsQ.data?.data.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Belum ada kunjungan tercatat.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border/60">
            {visitsQ.data.data.map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800">
                    {v.name}
                    {v.kind === 'rombongan' ? ` (${v.count} anak)` : ''}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[formatDateIDShort(v.date), v.time, v.detail, v.purpose].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <button className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-muted" aria-label="Aksi lainnya">
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="rounded-xl">
                    <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(v)}>
                      <Trash2 className="h-4 w-4" /> Hapus data
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </div>

      <VisitArchive archives={visitsQ.data?.archives ?? []} />

      <VisitDialog open={formOpen} onOpenChange={setFormOpen} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(v) => !v && setRemoving(null)}
        title="Hapus data kunjungan?"
        desc={`Kunjungan ${removing?.name ?? ''} akan dihapus permanen.`}
        loading={deleting}
        onConfirm={remove}
      />
    </div>
  )
}

function Curve({ title, unit, field, color, points }: { title: string; unit: string; field: 'loans' | 'visitors'; color: string; points: StatPoint[] }) {
  const total = points.reduce((a, p) => a + p[field], 0)
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="text-2xl font-bold text-slate-900">
        {total} <span className="text-sm font-normal text-muted-foreground">{unit}</span>
      </p>
      <div className="mt-3 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} minTickGap={24} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
            <Tooltip formatter={(v) => [`${v} ${unit}`, title]} />
            <Area type="monotone" dataKey={field} stroke={color} strokeWidth={2} fill={color} fillOpacity={0.12} activeDot={{ r: 5 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
