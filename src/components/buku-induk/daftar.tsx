'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Search,
  Plus,
  GraduationCap,
  Pencil,
  ArrowRight,
  X,
  Users,
  Mars,
  Venus,
  UserRound,
} from 'lucide-react'
import { apiGet, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { avatarColor, getInitials } from '@/lib/format'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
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
import { displayStatus, STATUS_BADGE, type BukuStudent } from '@/components/buku-induk/types'

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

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

const STATUS_OPTIONS = [
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Lulus', label: 'Lulus' },
  { value: 'Mutasi', label: 'Mutasi' },
]

const SORT_OPTIONS = [
  { value: 'nis-desc', label: 'NIS Terbesar' },
  { value: 'nis-asc', label: 'NIS Terkecil' },
  { value: 'name-asc', label: 'Nama A–Z' },
  { value: 'name-desc', label: 'Nama Z–A' },
  { value: 'class-asc', label: 'Kelas Terkecil' },
]

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

export function DaftarView({
  onOpenDetail,
  onOpenCreate,
  onOpenEdit,
  onOpenLulus,
}: {
  onOpenDetail: (id: number) => void
  onOpenCreate: () => void
  onOpenEdit: (s: BukuStudent) => void
  onOpenLulus: () => void
}) {
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [statusFilter, setStatusFilter] = useState('Aktif') // filter awal: Aktif
  const [sort, setSort] = useState('nis-desc') // urutan awal: NIS Terbesar
  const [classFilter, setClassFilter] = useState('all')
  const [yearFilter, setYearFilter] = useState('all')
  const [page, setPage] = useState(1)

  const params = qs({
    q: debouncedQ,
    status: statusFilter,
    classId: statusFilter === 'Aktif' ? classFilter : 'all',
    year: yearFilter,
    sort,
    page,
    perPage: 10,
  })
  const studentsQ = useQuery({
    queryKey: ['students', debouncedQ, statusFilter, sort, statusFilter === 'Aktif' ? classFilter : 'all', yearFilter, page],
    queryFn: () => apiGet<StudentsResponse>(`/students${params}`),
    placeholderData: (prev) => prev,
  })
  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const yearsQ = useQuery({ queryKey: ['student-years'], queryFn: () => apiGet<YearsResponse>('/students/years') })

  const students = studentsQ.data?.data ?? []

  // reset halaman saat filter berubah — disesuaikan saat render (pola resmi React)
  const filterKey = `${debouncedQ}|${statusFilter}|${sort}|${classFilter}|${yearFilter}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey)
    setPage(1)
  }

  // ganti status → reset filter tahun/kelas
  function changeStatus(v: string) {
    setStatusFilter(v)
    setYearFilter('all')
    setClassFilter('all')
  }

  const years = useMemo(() => {
    if (statusFilter === 'Lulus') return yearsQ.data?.graduateYears ?? []
    if (statusFilter === 'Mutasi') return yearsQ.data?.transferYears ?? []
    return []
  }, [statusFilter, yearsQ.data])

  const yearLabel = statusFilter === 'Lulus' ? 'Tahun Lulus' : 'Tahun Mutasi'

  const stats = useMemo(
    () => ({
      total: studentsQ.data?.total ?? 0,
      boys: students.filter((s) => s.gender === 'L').length,
      girls: students.filter((s) => s.gender === 'P').length,
    }),
    [studentsQ.data, students]
  )

  const totalPages = studentsQ.data?.totalPages ?? 1

  return (
    <div>
      {/* Judul + aksi (terpisah jauh dari kontrol pengurutan) */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Data Siswa</h2>
          <p className="text-xs text-muted-foreground">
            {studentsQ.data?.total ?? '…'} siswa {statusFilter.toLowerCase()}
            {yearFilter !== 'all' ? ` · ${yearLabel} ${yearFilter}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenLulus}
            className="h-9 gap-1.5 rounded-xl border-amber-200 bg-amber-50/60 text-amber-700 hover:bg-amber-100 hover:text-amber-800"
          >
            <GraduationCap className="h-4 w-4" />
            Siswa Lulus
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            onClick={onOpenCreate}
            className="h-9 gap-1.5 rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/25 transition-all hover:-translate-y-0.5 hover:bg-green-700 hover:shadow-xl hover:shadow-green-600/30"
          >
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </Button>
        </div>
      </div>

      {/* Filter status — di bawah judul, warna hijau sama dengan tombol Tambah Siswa */}
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <span className="text-sm font-semibold text-slate-700">Status Siswa:</span>
        <div className="inline-flex rounded-xl bg-muted/70 p-1" role="group" aria-label="Filter status siswa">
          {STATUS_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value
            return (
              <button
                key={opt.value}
                onClick={() => changeStatus(opt.value)}
                aria-pressed={active}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-all',
                  active
                    ? 'bg-green-600 text-white shadow-md shadow-green-600/25'
                    : 'text-slate-500 hover:text-slate-800'
                )}
              >
                {opt.label}
                <span className={cn('text-[11px] font-bold', active ? 'text-white/80' : 'text-muted-foreground')}>
                  {opt.value === 'Aktif' ? '' : ''}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Bar pencarian + pengurutan + filter */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, NIS, NISN, atau orang tua…"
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
        {statusFilter === 'Aktif' && (
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[150px]" aria-label="Filter kelas">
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
        )}
        {(statusFilter === 'Lulus' || statusFilter === 'Mutasi') && years.length > 0 && (
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[150px]" aria-label={`Filter ${yearLabel}`}>
              <SelectValue placeholder={`Semua ${yearLabel}`} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua {yearLabel}</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Statistik ringkas */}
      <StatRow
        items={[
          { label: 'Total Siswa', value: stats.total, sub: `filter: ${statusFilter}`, icon: Users, chip: 'bg-blue-100 text-blue-700' },
          { label: 'Laki-laki', value: stats.boys, sub: 'pada halaman ini', icon: Mars, chip: 'bg-sky-100 text-sky-700' },
          { label: 'Perempuan', value: stats.girls, sub: 'pada halaman ini', icon: Venus, chip: 'bg-pink-100 text-pink-700' },
          {
            label: statusFilter === 'Lulus' ? 'Tahun Tersedia' : 'Kelas Terdata',
            value: statusFilter === 'Lulus' ? years.length : classesQ.data?.length ?? '…',
            sub: statusFilter === 'Lulus' ? 'tahun lulus di data' : 'rombel aktif',
            icon: GraduationCap,
            chip: 'bg-brand-100 text-brand-700',
          },
        ]}
      />

      {/* Konten */}
      {studentsQ.isLoading ? (
        <TableSkeleton rows={6} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={debouncedQ ? `Tidak ada siswa yang cocok dengan "${debouncedQ}"` : `Belum ada siswa ${statusFilter.toLowerCase()}`}
          desc={debouncedQ ? 'Coba kata kunci lain atau ubah filter.' : 'Mulai dengan menambahkan siswa atau impor dari Excel.'}
          action={
            !debouncedQ && statusFilter === 'Aktif' ? (
              <Button onClick={onOpenCreate} className="gap-1.5 rounded-xl bg-green-600 hover:bg-green-700">
                <Plus className="h-4 w-4" /> Tambah Siswa
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Tabel desktop */}
          <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Siswa</th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">JK</th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kelas</th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Tempat, Tgl Lahir</th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Orang Tua</th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                    <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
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
                      className="cursor-pointer transition-colors hover:bg-blue-50/40"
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
                        {s.classroom?.name ? (
                          <span className="inline-flex rounded-lg bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">Kelas {s.classroom.name}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[170px] truncate text-slate-700">{s.birthPlace ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">{s.birthDate ?? ''}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[150px] truncate text-slate-700">{s.fatherName ?? s.motherName ?? s.guardianName ?? s.parentName ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">{s.parentPhone ?? ''}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold', STATUS_BADGE[s.status] ?? 'bg-slate-100 text-slate-600')}>
                          {displayStatus(s.status)}
                          {s.status === 'Lulus' && s.graduateYear ? ` ${s.graduateYear}` : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onOpenEdit(s)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                          title="Edit data siswa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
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
                className="w-full rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-colors hover:bg-blue-50/40"
              >
                <div className="flex items-center gap-3">
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', avatarColor(s.name))}>
                    {getInitials(s.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{s.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {s.nis}
                      {s.classroom?.name ? ` · ${s.classroom.name}` : ''}
                    </p>
                  </div>
                  <span className={cn('inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold', s.gender === 'L' ? 'bg-sky-100 text-sky-700' : s.gender === 'P' ? 'bg-pink-100 text-pink-700' : 'bg-amber-100 text-amber-700')}>
                    {s.gender || '?'}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {s.fatherName ?? s.motherName ?? s.guardianName ?? '—'}
                  </span>
                  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', STATUS_BADGE[s.status] ?? 'bg-slate-100 text-slate-600')}>
                    {displayStatus(s.status)}
                    {s.status === 'Lulus' && s.graduateYear ? ` ${s.graduateYear}` : ''}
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
                {studentsQ.data?.total ?? 0} siswa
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
        <UserRound className="h-0 w-0" aria-hidden />
      </span>
    </div>
  )
}
