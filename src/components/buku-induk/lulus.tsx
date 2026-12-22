'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  GraduationCap,
  Search,
  X,
  School,
  CalendarDays,
  ArrowLeft,
  Users,
  Mars,
  Venus,
} from 'lucide-react'
import { apiGet, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { avatarColor, formatDateID, getInitials } from '@/lib/format'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { StatRow } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { BukuStudent } from '@/components/buku-induk/types'

interface StudentsResponse {
  data: BukuStudent[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

interface YearsResponse {
  graduateYears: number[]
  transferYears: number[]
}

const SORT_OPTIONS = [
  { value: 'nis-desc', label: 'NIS Terbesar' },
  { value: 'nis-asc', label: 'NIS Terkecil' },
  { value: 'name-asc', label: 'Nama A–Z' },
  { value: 'name-desc', label: 'Nama Z–A' },
]

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/** Halaman siswa lulus: filter & sort per tahun lulus, jumlah lulusan sesuai filter */
export function LulusView({
  onOpenDetail,
  onBackToDaftar,
}: {
  onOpenDetail: (id: number) => void
  onBackToDaftar: () => void
}) {
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [yearFilter, setYearFilter] = useState('all')
  const [sort, setSort] = useState('nis-desc')
  const [page, setPage] = useState(1)

  const yearsQ = useQuery({ queryKey: ['student-years'], queryFn: () => apiGet<YearsResponse>('/students/years') })

  const params = qs({ q: debouncedQ, status: 'Lulus', year: yearFilter, sort, page, perPage: 10 })
  const studentsQ = useQuery({
    queryKey: ['students-grad', debouncedQ, yearFilter, sort, page],
    queryFn: () => apiGet<StudentsResponse>(`/students${params}`),
    placeholderData: (prev) => prev,
  })

  const students = studentsQ.data?.data ?? []
  const years = yearsQ.data?.graduateYears ?? []

  // reset halaman saat filter berubah — disesuaikan saat render (pola resmi React)
  const filterKey = `${debouncedQ}|${yearFilter}|${sort}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey)
    setPage(1)
  }

  const stats = useMemo(
    () => ({
      total: studentsQ.data?.total ?? 0,
      boys: students.filter((s) => s.gender === 'L').length,
      girls: students.filter((s) => s.gender === 'P').length,
    }),
    [studentsQ.data, students]
  )

  const totalPages = studentsQ.data?.totalPages ?? 1
  const activeYearLabel = yearFilter !== 'all' ? yearFilter : 'semua tahun'

  return (
    <div>
      {/* Kepala halaman */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
            <GraduationCap className="h-5 w-5 text-amber-600" /> Siswa Lulus
          </h2>
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-amber-700">{stats.total} lulusan</span> pada filter {activeYearLabel}
            {yearFilter !== 'all' ? '' : ` (tersedia tahun: ${years.join(', ') || '—'})`}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onBackToDaftar}
          className="h-9 w-fit gap-1.5 rounded-xl border-border bg-card"
        >
          <ArrowLeft className="h-4 w-4" /> Semua Data Siswa
        </Button>
      </div>

      {/* Statistik lulusan sesuai tahun yang difilter */}
      <StatRow
        items={[
          { label: 'Total Lulusan', value: stats.total, sub: `filter: ${activeYearLabel}`, icon: GraduationCap, chip: 'bg-amber-100 text-amber-700' },
          { label: 'Laki-laki', value: stats.boys, sub: 'pada halaman ini', icon: Mars, chip: 'bg-sky-100 text-sky-700' },
          { label: 'Perempuan', value: stats.girls, sub: 'pada halaman ini', icon: Venus, chip: 'bg-pink-100 text-pink-700' },
          { label: 'Tahun Tersedia', value: years.length, sub: 'tahun lulus di data', icon: CalendarDays, chip: 'bg-brand-100 text-brand-700' },
        ]}
      />

      {/* Filter bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, NIS, atau NISN lulusan…"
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
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[170px]" aria-label="Filter tahun lulus">
            <SelectValue placeholder="Semua Tahun" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tahun</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                Lulus {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[165px]" aria-label="Urutkan">
            <SelectValue placeholder="Urutkan" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Konten */}
      {studentsQ.isLoading ? (
        <TableSkeleton rows={6} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={debouncedQ ? `Tidak ada lulusan yang cocok dengan "${debouncedQ}"` : 'Belum ada siswa lulus pada filter ini'}
          desc={
            debouncedQ
              ? 'Coba kata kunci lain atau ubah filter tahun.'
              : 'Lulusan ditambahkan otomatis saat tahun pelajaran dilanjutkan, atau ubah status siswa menjadi Lulus.'
          }
        />
      ) : (
        <>
          {/* Tabel desktop */}
          <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Siswa</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">JK</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Tempat, Tgl Lahir</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Tahun Lulus</th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Sekolah Lanjutan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {students.map((s, i) => (
                  <motion.tr
                    key={s.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="cursor-pointer transition-colors hover:bg-amber-50/40"
                    onClick={() => onOpenDetail(s.id)}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', avatarColor(s.name))}>
                          {getInitials(s.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{s.name}</p>
                          <p className="font-mono text-xs text-muted-foreground">{s.nis}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold', s.gender === 'L' ? 'bg-sky-100 text-sky-700' : s.gender === 'P' ? 'bg-pink-100 text-pink-700' : 'bg-amber-100 text-amber-700')}>
                        {s.gender || '?'}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[170px] truncate text-slate-700">{s.birthPlace ?? '—'}</p>
                      <p className="text-xs text-muted-foreground">{s.birthDate ? formatDateID(s.birthDate) : ''}</p>
                    </td>
                    {/* badge status Lulus menampilkan tahun lulus; tanpa badge kelas */}
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200">
                        <GraduationCap className="h-3 w-3" />
                        Lulus {s.graduateYear ?? '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      {s.nextSchool ? (
                        <span className="flex items-center gap-1.5 text-slate-700">
                          <School className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="max-w-[200px] truncate">{s.nextSchool}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">— belum diisi</span>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Kartu mobile */}
          <div className="space-y-2.5 md:hidden">
            {students.map((s, i) => (
              <motion.button
                key={s.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                onClick={() => onOpenDetail(s.id)}
                className="w-full rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-colors hover:bg-amber-50/40"
              >
                <div className="flex items-center gap-3">
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', avatarColor(s.name))}>
                    {getInitials(s.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{s.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{s.nis}</p>
                  </div>
                  {/* badge Lulus + tahun; tanpa badge kelas */}
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200">
                    <GraduationCap className="h-3 w-3" />
                    {s.graduateYear ?? 'Lulus'}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-xs text-muted-foreground">
                    <School className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{s.nextSchool ?? '— sekolah lanjutan belum diisi'}</span>
                  </span>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                Halaman <span className="font-semibold text-slate-700">{page}</span> dari {totalPages} ·{' '}
                {studentsQ.data?.total ?? 0} lulusan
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

      <span className="sr-only">
        <Users className="h-0 w-0" aria-hidden />
      </span>
    </div>
  )
}
