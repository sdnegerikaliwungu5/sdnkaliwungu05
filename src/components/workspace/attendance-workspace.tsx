'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  Save,
  Search,
  Table2,
  Upload,
  Users,
  X,
  XCircle,
  CalendarRange,
  CalendarCheck,
  CalendarCog,
  CalendarX2,
  Plus,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPut, apiDownload, qs } from '@/lib/api'
import { useFocusStore } from '@/lib/focus-store'
import { downloadCSV, formatDateID, formatDateIDLong, toISODate } from '@/lib/format'
import { parseAttendanceImport, type ParsedAttendanceImport } from '@/lib/excel-io'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { HandwrittenText } from '@/components/ui/doodles'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

type AttendanceStatus = 'hadir' | 'sakit' | 'izin' | 'alpha'

interface AttendanceStudent {
  id: number
  nis: string
  name: string
  gender: string
  status: AttendanceStatus
  recorded: boolean
}

interface AttendanceDayInfo {
  effective: boolean
  dayName: string
  holidayName: string | null
  reason: string | null
}

interface AttendanceResponse {
  date: string
  filled: boolean
  dayInfo: AttendanceDayInfo
  students: AttendanceStudent[]
}

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
  homeroomTeacher: { name: string } | null
}

interface RecapStudent {
  id: number
  nis: string
  name: string
  gender: string
  hadir: number
  sakit: number
  izin: number
  alpha: number
  recorded: number
  rate: number | null
  details: { date: string; status: string }[]
}

interface RecapResponse {
  month: string
  classId: number
  students: RecapStudent[]
  daySummary: { date: string; hadir: number; sakit: number; izin: number; alpha: number; total: number }[]
  totals: { hadir: number; sakit: number; izin: number; alpha: number; recordedDays: number; rate: number | null }
  effectiveDays: { date: string; effective: boolean; holidayName: string | null; dayName: string }[]
  effectiveCount: number
  schoolDays: number[]
}

interface AttendanceConfigResponse {
  schoolDays: number[]
  holidays: { id: number; date: string; name: string }[]
  effectiveCount?: number | null
}

const STATUS_OPTIONS: {
  key: AttendanceStatus
  label: string
  active: string
  inactive: string
}[] = [
  {
    key: 'hadir',
    label: 'Hadir',
    active: 'bg-emerald-600 text-white shadow-sm',
    inactive: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
  },
  {
    key: 'sakit',
    label: 'Sakit',
    active: 'bg-amber-500 text-white shadow-sm',
    inactive: 'bg-amber-50 text-amber-700 hover:bg-amber-100',
  },
  {
    key: 'izin',
    label: 'Izin',
    active: 'bg-sky-600 text-white shadow-sm',
    inactive: 'bg-sky-50 text-sky-700 hover:bg-sky-100',
  },
  {
    key: 'alpha',
    label: 'Alpha',
    active: 'bg-rose-600 text-white shadow-sm',
    inactive: 'bg-rose-50 text-rose-700 hover:bg-rose-100',
  },
]

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/** Shift an ISO date by N days (timezone-safe, local) */
function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

const MONTH_LABEL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${MONTH_LABEL[m - 1]} ${y}`
}

/* ---------------- workspace ---------------- */

type AttendanceTab = 'harian' | 'rekap' | 'import' | 'pengaturan'

const TABS: { key: AttendanceTab; label: string; icon: LucideIcon }[] = [
  { key: 'harian', label: 'Absensi Harian', icon: ClipboardCheck },
  { key: 'rekap', label: 'Rekap Bulanan', icon: CalendarRange },
  { key: 'import', label: 'Import Daftar Hadir', icon: Upload },
  { key: 'pengaturan', label: 'Pengaturan Hari', icon: CalendarCog },
]

export function AttendanceWorkspace() {
  const [tab, setTab] = useState<AttendanceTab>('harian')

  return (
    <div>
      <PageHeader moduleKey="attendance" subtitle="Catat kehadiran harian, rekap bulanan, dan import daftar hadir" />

      {/* Tab nav */}
      <nav aria-label="Bagian Absensi" className="mb-5 -mt-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => {
            const Icon = t.icon
            const active = tab === t.key
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all',
                  active
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/25'
                    : 'border border-border bg-card text-slate-600 hover:bg-muted hover:text-slate-800'
                )}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            )
          })}
        </div>
      </nav>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {tab === 'harian' ? (
            <DailyAttendanceView />
          ) : tab === 'rekap' ? (
            <RecapBulananView />
          ) : tab === 'import' ? (
            <ImportAbsensiView />
          ) : (
            <HariEfektifView />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ================= ============ ================= */
/* ============ TAB 1: HARIAN (existing) ========= */
/* ================= ============ ================= */

function DailyAttendanceView() {
  const queryClient = useQueryClient()

  const [today] = useState(() => toISODate())
  const [date, setDate] = useState(() => toISODate())
  // kelas dari sinyal fokus antar-modul (dashboard "isi absensi") — dibaca sekali saat mount
  const [classId, setClassId] = useState(() => {
    const focused = useFocusStore.getState().classFocus['attendance']
    return focused != null ? String(focused) : ''
  })
  const [search, setSearch] = useState('')
  // draf status: override per tanggal+kelas agar tidak perlu efek sinkronisasi
  const [statusOverrides, setStatusOverrides] = useState<{
    key: string
    values: Record<number, AttendanceStatus>
  }>({ key: '', values: {} })

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })

  // default ke kelas pertama saat belum memilih (turunan render, tanpa efek)
  const effectiveClassId =
    classId || (classesQ.data?.length ? String(classesQ.data[0].id) : '')

  const attendanceQ = useQuery({
    queryKey: ['attendance', date, effectiveClassId],
    queryFn: () =>
      apiGet<AttendanceResponse>(`/attendance${qs({ date, classId: effectiveClassId })}`),
    enabled: !!effectiveClassId,
  })

  const students = attendanceQ.data?.students ?? []
  const activeClass = classesQ.data?.find((c) => String(c.id) === effectiveClassId)
  const dayInfo = attendanceQ.data?.dayInfo
  const notEffective = !!dayInfo && !dayInfo.effective

  // konsumsi sinyal fokus (mutasi store eksternal, bukan state React)
  useEffect(() => {
    if (useFocusStore.getState().classFocus['attendance'] != null) {
      useFocusStore.getState().setClassFocus('attendance', null)
    }
  }, [])

  const rosterKey = `${date}|${effectiveClassId}`
  const overrides = statusOverrides.key === rosterKey ? statusOverrides.values : {}
  const statusOf = (s: AttendanceStudent): AttendanceStatus => overrides[s.id] ?? s.status ?? 'hadir'
  const dirty = students.some((s) => statusOf(s) !== (s.status ?? 'hadir'))

  const counts = useMemo(() => {
    let hadir = 0
    let sakit = 0
    let izin = 0
    let alpha = 0
    for (const s of students) {
      const st = statusOf(s)
      if (st === 'hadir') hadir++
      else if (st === 'sakit') sakit++
      else if (st === 'izin') izin++
      else alpha++
    }
    const total = students.length
    return { total, hadir, sakit, izin, alpha, rate: total ? Math.round((hadir / total) * 100) : 0 }
  }, [students, overrides])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return students
    return students.filter((s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q))
  }, [students, search])

  /* ---- handlers ---- */

  function setStatus(studentId: number, status: AttendanceStatus) {
    setStatusOverrides({ key: rosterKey, values: { ...overrides, [studentId]: status } })
  }

  function markAllPresent() {
    if (!students.length || notEffective) return
    const values: Record<number, AttendanceStatus> = {}
    for (const s of students) values[s.id] = 'hadir'
    setStatusOverrides({ key: rosterKey, values })
    toast.success('Semua siswa ditandai hadir')
  }

  const saveMutation = useMutation({
    mutationFn: () =>
      apiPost<{ success: boolean; saved: number }>('/attendance', {
        date,
        records: students.map((s) => ({ studentId: s.id, status: statusOf(s) })),
      }),
    onSuccess: (res) => {
      toast.success(`Absensi kelas ${activeClass?.name ?? ''} dicatat`, {
        description: `${formatDateIDLong(date)} · ${res.saved} siswa · pantau ikon awan`,
      })
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
      queryClient.invalidateQueries({ queryKey: ['attendance-recap'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan absensi')
    },
  })

  function handleSave() {
    if (!students.length) {
      toast.info('Tidak ada siswa untuk diabsen')
      return
    }
    saveMutation.mutate()
  }

  function handleExport() {
    if (!filtered.length) {
      toast.info('Tidak ada data untuk diekspor')
      return
    }
    downloadCSV(
      `absensi-kelas-${activeClass?.name ?? 'kelas'}-${date}.csv`,
      ['No', 'NIS', 'Nama Siswa', 'Status'],
      filtered.map((s, i) => [
        i + 1,
        s.nis,
        s.name,
        STATUS_OPTIONS.find((o) => o.key === statusOf(s))?.label ?? 'Hadir',
      ])
    )
    toast.success('File CSV berhasil diunduh!')
  }

  const saveDisabled = saveMutation.isPending || !students.length || notEffective

  return (
    <div>
      {/* Peringatan: tanggal bukan hari efektif */}
      {notEffective && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 shadow-sm">
          <CalendarX2 className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-rose-800">Bukan hari efektif sekolah</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
              {dayInfo.reason ?? ''}. Kehadiran hanya diinput pada hari masuk sekolah —
              atur hari masuk &amp; hari libur pada tab <b>Pengaturan Hari</b>.
            </p>
          </div>
        </div>
      )}

      {/* Filter bar: kelas + tanggal + cari + aksi */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <Select value={effectiveClassId || undefined} onValueChange={setClassId}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[160px]">
            <SelectValue placeholder="Pilih Kelas" />
          </SelectTrigger>
          <SelectContent>
            {classesQ.data?.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                Kelas {c.name} ({c.studentCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1 rounded-xl border border-border bg-background px-1.5 py-1 lg:w-auto">
          <button
            onClick={() => setDate((d) => addDays(d, -1))}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-cyan-600 transition-colors hover:bg-cyan-50"
            aria-label="Hari sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-0 flex-1 truncate px-1 text-center text-sm font-medium text-slate-700">
            <span className="hidden sm:inline">{formatDateIDLong(date)}</span>
            <span className="sm:hidden">{formatDateID(date)}</span>
          </span>
          <button
            onClick={() => setDate((d) => addDays(d, 1))}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-cyan-600 transition-colors hover:bg-cyan-50"
            aria-label="Hari berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {date !== today && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDate(today)}
            className="h-10 gap-1.5 rounded-xl border-cyan-200 bg-cyan-50 text-cyan-700 hover:bg-cyan-100 hover:text-cyan-800"
          >
            <CalendarDays className="h-4 w-4" />
            Hari Ini
          </Button>
        )}

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS siswa…"
            className="h-10 rounded-xl border-border bg-background pl-10"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-muted p-1 text-slate-400 hover:text-slate-700"
              aria-label="Bersihkan pencarian"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="h-10 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Ekspor CSV</span>
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saveDisabled}
            className="h-10 gap-1.5 rounded-xl bg-cyan-600 text-white shadow-lg shadow-cyan-600/20 transition-all hover:-translate-y-0.5 hover:bg-cyan-700 hover:shadow-xl hover:shadow-cyan-600/30"
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Simpan
          </Button>
        </div>
      </div>

      {/* Ringkasan + aksi cepat */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="gap-1.5 rounded-lg bg-cyan-100 px-3 py-1.5 text-xs font-semibold text-cyan-700">
            <Users className="h-3.5 w-3.5" />
            {counts.total} siswa
          </Badge>
          <Badge className="gap-1.5 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Hadir {counts.hadir}
          </Badge>
          <Badge className="gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Sakit {counts.sakit}
          </Badge>
          <Badge className="gap-1.5 rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-semibold text-sky-700">
            <Info className="h-3.5 w-3.5" />
            Izin {counts.izin}
          </Badge>
          <Badge className="gap-1.5 rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">
            <XCircle className="h-3.5 w-3.5" />
            Alpha {counts.alpha}
          </Badge>
          <Badge className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-bold text-cyan-700">
            {counts.rate}% Kehadiran
          </Badge>
          {attendanceQ.data?.filled && (
            <Badge className="gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Sudah diisi ✓
            </Badge>
          )}
          {dirty && (
            <HandwrittenText className="text-sm text-cyan-600">
              ada perubahan, jangan lupa disimpan ya!
            </HandwrittenText>
          )}
        </div>
        <Button
          size="sm"
          onClick={markAllPresent}
          disabled={!students.length || notEffective}
          className="h-9 shrink-0 gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 text-cyan-700 shadow-none hover:bg-cyan-100 hover:text-cyan-800"
        >
          <CheckCheck className="h-4 w-4" />
          Tandai Semua Hadir
        </Button>
      </div>

      {/* Daftar siswa */}
      {attendanceQ.isPending ? (
        <TableSkeleton rows={6} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Belum ada siswa di kelas ini"
          desc="Pilih kelas lain atau tambahkan siswa terlebih dahulu lewat menu Buku Induk."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={`Tidak ada siswa yang cocok dengan "${search}"`}
          desc="Coba kata kunci lain atau bersihkan pencarian."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="w-12 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">No</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Siswa</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Kehadiran
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filtered.map((s, i) => (
                  <motion.tr
                    key={s.id}
                    variants={rowVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: i * 0.02 }}
                    className="transition-colors hover:bg-cyan-50/40"
                  >
                    <td className="px-5 py-3 text-sm font-medium text-cyan-700">{i + 1}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                            s.gender === 'L' ? 'bg-sky-100 text-sky-700' : 'bg-pink-100 text-pink-700'
                          )}
                        >
                          {s.gender}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{s.name}</p>
                          <p className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                            {s.nis}
                            {s.recorded && (
                              <span
                                className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500"
                                title="Sudah terekam sebelumnya"
                              />
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end">
                        <StatusPillGroup
                          value={statusOf(s)}
                          onChange={(st) => setStatus(s.id, st)}
                          disabled={notEffective}
                        />
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((s, i) => (
              <motion.div
                key={s.id}
                variants={rowVariants}
                initial="hidden"
                animate="show"
                transition={{ delay: i * 0.03 }}
                className="rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      s.gender === 'L' ? 'bg-sky-100 text-sky-700' : 'bg-pink-100 text-pink-700'
                    )}
                  >
                    {s.gender}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{s.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{s.nis}</p>
                  </div>
                  {s.recorded && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                </div>
                <StatusPillGroup
                  compact
                  disabled={notEffective}
                  value={statusOf(s)}
                  onChange={(st) => setStatus(s.id, st)}
                />
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/* ================= =================== ================= */
/* ============ TAB 2: REKAP BULANAN ================ */
/* ================= =================== ================= */

function RecapBulananView() {
  const [exportingExcel, setExportingExcel] = useState(false)
  const [month, setMonth] = useState(() => toISODate().slice(0, 7))
  const [classId, setClassId] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [search, setSearch] = useState('')

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const effectiveClassId = classId || (classesQ.data?.length ? String(classesQ.data[0].id) : '')
  const activeClass = classesQ.data?.find((c) => String(c.id) === effectiveClassId)

  const recapQ = useQuery({
    queryKey: ['attendance-recap', month, effectiveClassId],
    queryFn: () => apiGet<RecapResponse>(`/attendance/recap${qs({ month, classId: effectiveClassId })}`),
    enabled: !!effectiveClassId && /^\d{4}-\d{2}$/.test(month),
  })

  const students = recapQ.data?.students ?? []
  const totals = recapQ.data?.totals

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return students
    return students.filter((s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q))
  }, [students, search])

  async function exportExcel() {
    if (!students.length) {
      toast.info('Tidak ada data rekap untuk diekspor')
      return
    }
    setExportingExcel(true)
    try {
      await apiDownload(
        `/attendance/export${qs({ month, classId: effectiveClassId })}`,
        `Rekap_Kehadiran_Kelas_${activeClass?.name ?? 'kelas'}_${month}.xlsx`
      )
      toast.success('Rekap kehadiran diunduh!', {
        description: '3 sheet: Bulanan · Persentase Bulanan · Persentase Semester',
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor')
    } finally {
      setExportingExcel(false)
    }
  }

  function exportSiswaCsv() {
    if (!filtered.length) {
      toast.info('Tidak ada data rekap untuk diekspor')
      return
    }
    downloadCSV(
      `rekap-hadir-kelas-${activeClass?.name ?? 'kelas'}-${month}.csv`,
      ['No', 'NIS', 'Nama Siswa', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Hari Terekam', '% Kehadiran'],
      filtered.map((s, i) => [
        i + 1, s.nis, s.name, s.hadir, s.sakit, s.izin, s.alpha, s.recorded,
        s.rate != null ? `${s.rate}%` : '-',
      ])
    )
    toast.success('Rekap bulanan per siswa diunduh!')
  }

  function exportHarianCsv() {
    const days = recapQ.data?.daySummary ?? []
    if (!days.length) {
      toast.info('Belum ada absensi tercatat pada bulan ini')
      return
    }
    downloadCSV(
      `ringkasan-harian-kelas-${activeClass?.name ?? 'kelas'}-${month}.csv`,
      ['Tanggal', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Total Terekam'],
      days.map((d) => [formatDateID(d.date), d.hadir, d.sakit, d.izin, d.alpha, d.total])
    )
    toast.success('Ringkasan harian diunduh!')
  }

  return (
    <div>
      {/* Filter: kelas + bulan + cari + ekspor */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <Select value={effectiveClassId || undefined} onValueChange={setClassId}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background lg:w-[160px]">
            <SelectValue placeholder="Pilih Kelas" />
          </SelectTrigger>
          <SelectContent>
            {classesQ.data?.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                Kelas {c.name} ({c.studentCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative lg:w-[210px]">
          <CalendarRange className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-10 rounded-xl border-border bg-background pl-10"
            aria-label="Pilih bulan rekap"
          />
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS siswa…"
            className="h-10 rounded-xl border-border bg-background pl-10"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-muted p-1 text-slate-400 hover:text-slate-700"
              aria-label="Bersihkan pencarian"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            size="sm"
            onClick={exportExcel}
            disabled={exportingExcel || !students.length}
            className="h-10 gap-1.5 rounded-xl bg-cyan-600 text-white shadow-lg shadow-cyan-600/25 hover:bg-cyan-700"
          >
            {exportingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
            <span className="hidden sm:inline">Ekspor Excel</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportSiswaCsv}
            title="Rekap per siswa (CSV)"
            className="h-10 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">CSV Siswa</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportHarianCsv}
            title="Ringkasan harian (CSV)"
            className="h-10 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
          >
            <Table2 className="h-4 w-4" />
            <span className="hidden sm:inline">CSV Harian</span>
          </Button>
        </div>
      </div>

      {/* Ringkasan bulan */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm">
        <Badge className="gap-1.5 rounded-lg bg-cyan-100 px-3 py-1.5 text-xs font-semibold text-cyan-700">
          <CalendarRange className="h-3.5 w-3.5" />
          {monthLabel(month)} · Kelas {activeClass?.name ?? '—'}
        </Badge>
        <Badge className="gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
          <Users className="h-3.5 w-3.5" />
          {students.length} siswa
        </Badge>
        <Badge className="gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <CalendarCheck className="h-3.5 w-3.5" />
          {recapQ.data?.effectiveCount ?? '–'} hari efektif
        </Badge>
        {totals && (
          <>
            <Badge className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-bold text-cyan-700">
              {totals.recordedDays}/{recapQ.data?.effectiveCount ?? '–'} hari terekam
            </Badge>
            <Badge className="gap-1.5 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />H {totals.hadir}
            </Badge>
            <Badge className="gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" />S {totals.sakit}
            </Badge>
            <Badge className="gap-1.5 rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-semibold text-sky-700">
              <Info className="h-3.5 w-3.5" />I {totals.izin}
            </Badge>
            <Badge className="gap-1.5 rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">
              <XCircle className="h-3.5 w-3.5" />A {totals.alpha}
            </Badge>
            {totals.rate != null && (
              <Badge className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">
                {totals.rate}% kehadiran
              </Badge>
            )}
          </>
        )}
      </div>

      {/* Tabel rekap */}
      {recapQ.isPending ? (
        <TableSkeleton rows={6} />
      ) : !effectiveClassId ? (
        <EmptyState icon={ClipboardCheck} title="Belum ada kelas" desc="Tambahkan kelas terlebih dahulu di modul lain." />
      ) : students.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="Belum ada siswa di kelas ini"
          desc="Pilih kelas lain atau tambahkan siswa lewat Buku Induk."
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title={`Tidak ada siswa yang cocok dengan "${search}"`} desc="Coba kata kunci lain." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="w-10 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500"></th>
                  <th className="w-12 px-2 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">No</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Siswa</th>
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-emerald-700">Hadir</th>
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-amber-700">Sakit</th>
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-sky-700">Izin</th>
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-rose-700">Alpha</th>
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Terekam / Efektif
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filtered.map((s, i) => {
                  const expanded = expandedId === s.id
                  return (
                    <Fragment key={s.id}>
                      <motion.tr
                        variants={rowVariants}
                        initial="hidden"
                        animate="show"
                        transition={{ delay: Math.min(i * 0.02, 0.3) }}
                        className={cn('transition-colors hover:bg-cyan-50/40', expanded && 'bg-cyan-50/30')}
                      >
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setExpandedId(expanded ? null : s.id)}
                            disabled={!s.details.length}
                            className={cn(
                              'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
                              s.details.length ? 'text-cyan-600 hover:bg-cyan-100' : 'text-slate-300'
                            )}
                            aria-label={expanded ? 'Tutup detail' : 'Lihat detail kehadiran'}
                            aria-expanded={expanded}
                          >
                            <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
                          </button>
                        </td>
                        <td className="px-2 py-3 text-sm font-medium text-cyan-700">{i + 1}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                                s.gender === 'L' ? 'bg-sky-100 text-sky-700' : 'bg-pink-100 text-pink-700'
                              )}
                            >
                              {s.gender}
                            </span>
                          <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-800">{s.name}</p>
                              <p className="font-mono text-xs text-muted-foreground">{s.nis}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-emerald-700">{s.hadir || '–'}</td>
                        <td className="px-3 py-3 text-center font-semibold text-amber-700">{s.sakit || '–'}</td>
                        <td className="px-3 py-3 text-center font-semibold text-sky-700">{s.izin || '–'}</td>
                        <td className="px-3 py-3 text-center font-semibold text-rose-700">{s.alpha || '–'}</td>
                        <td className="px-3 py-3 text-center text-slate-500">
                          {s.recorded || '–'}
                          <span className="text-[10px] text-muted-foreground">
                            /{recapQ.data?.effectiveCount ?? '–'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {s.rate != null ? (
                            <span
                              className={cn(
                                'inline-block rounded-lg px-2.5 py-1 text-xs font-bold',
                                s.rate >= 90
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                  : s.rate >= 75
                                    ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                              )}
                            >
                              {s.rate}%
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </motion.tr>
                      {expanded && s.details.length > 0 && (
                        <tr className="bg-cyan-50/20">
                          <td colSpan={9} className="px-4 pb-4 pt-1">
                            <div className="flex flex-wrap gap-1.5 pl-10">
                              {s.details.map((d) => {
                                const opt = STATUS_OPTIONS.find((o) => o.key === d.status)
                                return (
                                  <span
                                    key={d.date}
                                    className={cn(
                                      'rounded-lg px-2.5 py-1 text-[11px] font-semibold ring-1',
                                      d.status === 'hadir'
                                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                        : d.status === 'sakit'
                                          ? 'bg-amber-50 text-amber-700 ring-amber-200'
                                          : d.status === 'izin'
                                            ? 'bg-sky-50 text-sky-700 ring-sky-200'
                                            : 'bg-rose-50 text-rose-700 ring-rose-200'
                                    )}
                                  >
                                    {formatDateID(d.date)} · {opt?.label ?? d.status}
                                  </span>
                                )
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {recapQ.data && recapQ.data.students.length > 0 && (recapQ.data.totals.recordedDays ?? 0) === 0 && (
        <p className="mt-3 rounded-xl bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
          Belum ada absensi tercatat pada {monthLabel(month)} — isi lewat tab Absensi Harian atau import daftar hadir.
        </p>
      )}

      {recapQ.data && (recapQ.data.effectiveCount ?? 0) === 0 && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-700">
          Bulan ini tidak memiliki hari efektif — periksa pengaturan hari masuk &amp; daftar libur di tab Pengaturan Hari.
        </p>
      )}
    </div>
  )
}

/* ================= =================== ================= */
/* ============ TAB 3: IMPORT DAFTAR HADIR ========= */
/* ================= =================== ================= */

function ImportAbsensiView() {
  const queryClient = useQueryClient()
  const [month, setMonth] = useState(() => toISODate().slice(0, 7))
  const [classId, setClassId] = useState('')
  const [parsing, setParsing] = useState(false)
  const [parsed, setParsed] = useState<ParsedAttendanceImport | null>(null)
  const [importing, setImporting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [saveHolidays, setSaveHolidays] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const effectiveClassId = classId || (classesQ.data?.length ? String(classesQ.data[0].id) : '')
  const activeClass = classesQ.data?.find((c) => String(c.id) === effectiveClassId)

  /* konfigurasi hari efektif (hari masuk + libur) — untuk info & penanda merah */
  const configQ = useQuery({
    queryKey: ['attendance-config', month],
    queryFn: () => apiGet<AttendanceConfigResponse>(`/attendance/config${qs({ month })}`),
  })
  const schoolDays = configQ.data?.schoolDays ?? [1, 2, 3, 4, 5]

  /* daftar siswa kelas terpilih — untuk pengecekan nama/NIS */
  const rosterQ = useQuery({
    queryKey: ['attendance-roster', effectiveClassId],
    queryFn: () => apiGet<AttendanceResponse>(`/attendance${qs({ classId: effectiveClassId })}`),
    enabled: !!effectiveClassId,
  })
  const rosterNis = useMemo(() => new Set((rosterQ.data?.students ?? []).map((s) => s.nis)), [rosterQ.data])
  const rosterNames = useMemo(
    () => new Set((rosterQ.data?.students ?? []).map((s) => s.name.trim().toLowerCase())),
    [rosterQ.data]
  )
  const unknownRows = useMemo(
    () =>
      parsed
        ? [
            ...new Set(
              parsed.rows
                .filter(
                  (r) =>
                    (r.nis && !rosterNis.has(r.nis)) ||
                    (!r.nis && r.name && !rosterNames.has(r.name.trim().toLowerCase()))
                )
                .map((r) => r.nis || r.name)
            ),
          ]
        : [],
    [parsed, rosterNis, rosterNames]
  )

  const filledCount = useMemo(
    () => (parsed ? parsed.rows.reduce((a, r) => a + Object.keys(r.cells).length, 0) : 0),
    [parsed]
  )

  /* kolom merah = hari libur tercatat di file, atau bukan hari masuk */
  const holidayDates = useMemo(
    () => new Map((parsed?.holidays ?? []).map((h) => [h.date, h.name])),
    [parsed]
  )
  const isNonEffective = (iso: string) => {
    if (holidayDates.has(iso)) return true
    const dow = new Date(`${iso}T00:00:00`).getDay()
    return !schoolDays.includes(dow)
  }

  function handleTemplate() {
    if (!(rosterQ.data?.students.length)) {
      toast.info('Belum ada siswa di kelas ini')
      return
    }
    setDownloading(true)
    apiDownload(
      `/attendance/template${qs({ month, classId: effectiveClassId })}`,
      `Template_Daftar_Hadir_Kelas_${activeClass?.name ?? 'kelas'}_${month}.xlsx`
    )
      .then(() => {
        toast.success('Template daftar hadir diunduh', {
          description: `${rosterQ.data?.students.length ?? 0} siswa · ${monthLabel(
            month
          )} — kolom merah = hari libur; isi H/S/I/A pada hari efektif saja.`,
        })
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Gagal mengunduh template'))
      .finally(() => setDownloading(false))
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setParsing(true)
    try {
      const result = await parseAttendanceImport(file)
      // kelas & bulan mengikuti isi file, bukan pilihan dropdown
      const room = classesQ.data?.find((c) => c.name.toLowerCase() === result.className.toLowerCase())
      if (!room) throw new Error(`Kelas "${result.className}" pada file tidak ada di daftar kelas Anda`)
      setClassId(String(room.id))
      setMonth(result.month)
      if (!result.rows.length && !result.holidays.length) {
        toast.info('Tidak ada isian absensi pada file', {
          description: 'Pastikan sel tanggal sudah diisi kode H/S/I/A.',
        })
        setParsed(null)
        return
      }
      setParsed(result)
      toast.success(`File Kelas ${room.name} · ${monthLabel(result.month)}: ${result.rows.length} siswa`, {
        description: `${result.rows.reduce((a, r) => a + Object.keys(r.cells).length, 0)} sel absensi terisi${
          result.holidays.length ? ` · ${result.holidays.length} hari libur terdeteksi` : ''
        }${result.invalid.length ? ` · ${result.invalid.length} sel tidak valid` : ''}.`,
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal membaca file')
      setParsed(null)
    } finally {
      setParsing(false)
    }
  }

  async function handleImport() {
    if (!parsed) return
    const records = parsed.rows.flatMap((r) =>
      Object.entries(r.cells).map(([date, status]) => ({ nis: r.nis, name: r.name, date, status }))
    )
    const holidays = saveHolidays ? parsed.holidays : []
    if (!records.length && !holidays.length) {
      toast.info('Tidak ada sel absensi untuk diimpor')
      return
    }
    setImporting(true)
    try {
      const res = await apiPost<{
        saved: number
        skipped: number
        savedHolidays: number
        errors: { nis: string; message: string }[]
        total: number
      }>('/attendance/import', { classId: Number(effectiveClassId), records, holidays })
      if (res.saved > 0 || res.savedHolidays > 0) {
        toast.success(`Import daftar hadir berhasil: ${res.saved} sel absensi`, {
          description: [
            res.savedHolidays ? `${res.savedHolidays} hari libur tersimpan ke Pengaturan Hari` : '',
            res.errors.length
              ? `${res.errors.length} baris dilewati — periksa daftar masalah di bawah.`
              : `Kelas ${activeClass?.name ?? ''} · ${monthLabel(month)}.`,
          ]
            .filter(Boolean)
            .join(' · '),
        })
      } else {
        toast.error('Tidak ada data tersimpan', {
          description: 'Semua baris gagal — periksa nama/NIS & format tanggal pada file.',
        })
      }
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
      queryClient.invalidateQueries({ queryKey: ['attendance-recap'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      if (res.savedHolidays) queryClient.invalidateQueries({ queryKey: ['attendance-config'] })
      if (!res.errors.length) setParsed(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengimpor')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Langkah 1: pilih kelas & bulan → unduh template */}
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-600 text-[11px] font-bold text-white">1</span>
          Unduh Template Daftar Hadir
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Template berisi daftar siswa + kolom tanggal satu bulan — <b className="text-rose-600">kolom merah = hari libur</b> (hari
          non-masuk &amp; hari libur nasional berikut keterangannya). Isi kode
          <b className="mx-1 text-slate-700">H</b>(hadir) /
          <b className="mx-1 text-slate-700">S</b>(sakit) /
          <b className="mx-1 text-slate-700">I</b>(izin) /
          <b className="mx-1 text-slate-700">A</b>(tanpa keterangan) hanya pada hari efektif.
        </p>
        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Select
            value={effectiveClassId || undefined}
            onValueChange={(v) => {
              setClassId(v)
              setParsed(null)
            }}
          >
            <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[170px]">
              <SelectValue placeholder="Pilih Kelas" />
            </SelectTrigger>
            <SelectContent>
              {classesQ.data?.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  Kelas {c.name} ({c.studentCount})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative sm:w-[210px]">
            <CalendarRange className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value)
                setParsed(null)
              }}
              className="h-10 rounded-xl border-border bg-background pl-10"
              aria-label="Pilih bulan daftar hadir"
            />
          </div>
          <Button
            onClick={handleTemplate}
            disabled={downloading || rosterQ.isPending || !(rosterQ.data?.students.length)}
            className="h-10 gap-1.5 rounded-xl bg-cyan-600 text-white shadow-lg shadow-cyan-600/25 hover:bg-cyan-700"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
            Unduh Template
          </Button>
        </div>
        {configQ.data && (
          <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/60 px-3 py-1.5 text-[11px] text-muted-foreground">
            <CalendarCheck className="h-3.5 w-3.5 text-emerald-600" />
            {monthLabel(month)} · {configQ.data.effectiveCount ?? '–'} hari efektif · hari masuk{' '}
            {[0, 1, 2, 3, 4, 5, 6]
              .filter((d) => schoolDays.includes(d))
              .map((d) => ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d])
              .join(', ')}
          </p>
        )}
      </div>

      {/* Langkah 2: unggah file terisi */}
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-600 text-[11px] font-bold text-white">2</span>
          Unggah File Daftar Hadir
        </h3>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={handleFile}
          aria-label="Pilih file daftar hadir"
        />
        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Button
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={parsing}
            className="h-10 gap-1.5 rounded-xl border-cyan-200 bg-cyan-50 text-cyan-700 hover:bg-cyan-100"
          >
            {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Pilih File (.xlsx / .csv)
          </Button>
          {parsed && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setParsed(null)}
              className="h-9 rounded-xl text-muted-foreground hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" /> Bersihkan hasil baca
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            Menerima file hasil template — kolom kosong tidak mengubah absensi lama.
          </p>
        </div>
      </div>

      {parsed && (
        <p className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-semibold text-cyan-800">
          Akan diimpor ke Kelas {parsed.className} · {monthLabel(parsed.month)} (sesuai isi file)
        </p>
      )}

      {/* Langkah 3: pratinjau & impor */}
      {parsed && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm"
        >
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-600 text-[11px] font-bold text-white">3</span>
              Pratinjau &amp; Import
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="gap-1 rounded-lg bg-cyan-100 px-3 py-1.5 text-xs font-semibold text-cyan-700">
                <Users className="h-3.5 w-3.5" />{parsed.rows.length} siswa
              </Badge>
              <Badge className="gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />{filledCount} sel terisi
              </Badge>
              {parsed.holidays.length > 0 && (
                <Badge className="gap-1 rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">
                  <CalendarX2 className="h-3.5 w-3.5" />{parsed.holidays.length} hari libur
                </Badge>
              )}
              {parsed.invalid.length > 0 && (
                <Badge className="gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700">
                  <XCircle className="h-3.5 w-3.5" />{parsed.invalid.length} tak valid
                </Badge>
              )}
            </div>
          </div>

          {/* hari libur terdeteksi */}
          {parsed.holidays.length > 0 && (
            <div className="mb-3.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={saveHolidays}
                  onChange={(e) => setSaveHolidays(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-rose-600"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-rose-800">
                    Simpan {parsed.holidays.length} hari libur terdeteksi ke Pengaturan Hari
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {parsed.holidays.map((h) => (
                      <span
                        key={h.date}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200"
                        title={h.name}
                      >
                        {formatDateID(h.date)} · {h.name}
                      </span>
                    ))}
                  </span>
                </span>
              </label>
            </div>
          )}

          {/* tabel pratinjau: siswa × tanggal (kolom merah = libur) */}
          <div className="max-h-96 overflow-auto rounded-xl border border-border/70">
            <table className="w-full min-w-max border-collapse text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="bg-muted/90 backdrop-blur">
                  <th className="sticky left-0 z-20 min-w-[150px] bg-muted/95 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur">
                    Siswa
                  </th>
                  {parsed.dates.map((d) => {
                    const off = isNonEffective(d)
                    return (
                      <th
                        key={d}
                        title={off ? (holidayDates.get(d) ?? 'Bukan hari masuk') : d}
                        className={cn(
                          'min-w-[34px] px-1 py-2 text-center text-[10px] font-semibold',
                          off ? 'bg-rose-100 text-rose-600' : 'text-slate-500'
                        )}
                      >
                        {d.slice(8)}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {parsed.rows.map((r) => (
                  <tr key={r.nis || r.name} className="hover:bg-cyan-50/40">
                    <td className="sticky left-0 z-10 bg-card px-3 py-1.5">
                      <p className="truncate text-xs font-semibold text-slate-800">
                        {r.name || <span className="text-muted-foreground">(tanpa nama)</span>}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">{r.nis}</p>
                    </td>
                    {parsed.dates.map((d) => {
                      const code = r.cells[d]
                      const off = isNonEffective(d)
                      return (
                        <td key={d} className={cn('px-1 py-1.5 text-center', off && 'bg-rose-50/60')}>
                          {code ? (
                            <span
                              className={cn(
                                'inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold',
                                code === 'H'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : code === 'S'
                                    ? 'bg-amber-100 text-amber-700'
                                    : code === 'I'
                                      ? 'bg-sky-100 text-sky-700'
                                      : 'bg-rose-100 text-rose-700'
                              )}
                              title={`${d}: ${code}`}
                            >
                              {code}
                            </span>
                          ) : off ? (
                            <span className="text-[10px] text-rose-300" title={holidayDates.get(d) ?? 'Bukan hari masuk'}>
                              ×
                            </span>
                          ) : (
                            <span className="text-slate-300">·</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* masalah: kode tak valid & siswa tak dikenal */}
          {(parsed.invalid.length > 0 || unknownRows.length > 0) && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" /> Perlu diperhatikan ({parsed.invalid.length + unknownRows.length})
              </p>
              <ul className="mt-1.5 max-h-28 space-y-0.5 overflow-y-auto text-[11px] leading-relaxed text-amber-700">
                {unknownRows.slice(0, 6).map((key) => (
                  <li key={key}>
                    {key} tidak ada di kelas ini / Buku Induk — baris tetap dikirim, server akan memeriksa ulang.
                  </li>
                ))}
                {parsed.invalid.slice(0, 10).map((v, i) => (
                  <li key={`${v.nis}-${v.date}-${i}`}>
                    {v.nis} · {v.date}: kode &quot;{v.raw}&quot; tidak dikenali — sel dilewati.
                  </li>
                ))}
                {parsed.invalid.length > 10 && <li>… dan {parsed.invalid.length - 10} sel lainnya.</li>}
              </ul>
            </div>
          )}

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setParsed(null)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button
              onClick={handleImport}
              disabled={importing || (filledCount === 0 && (parsed.holidays.length === 0 || !saveHolidays))}
              className="h-10 gap-1.5 rounded-xl bg-cyan-600 text-white shadow-lg shadow-cyan-600/25 hover:bg-cyan-700"
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Import {filledCount} Sel Absensi
            </Button>
          </div>
        </motion.div>
      )}

      {!parsed && (
        <p className="rounded-xl bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
          Alur import: unduh template → isi kode absensi pada hari efektif → unggah → periksa pratinjau → import.
          Kolom merah (hari libur) otomatis dilewati; keterangan libur nasional ikut tersimpan ke Pengaturan Hari.
        </p>
      )}
    </div>
  )
}

/* ================= ====== ================= */
/* ===== TAB 4: PENGATURAN HARI EFEKTIF ==== */
/* ================= ====== ================= */

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function HariEfektifView() {
  const queryClient = useQueryClient()
  const configQ = useQuery({
    queryKey: ['attendance-config'],
    queryFn: () => apiGet<AttendanceConfigResponse>('/attendance/config'),
  })

  /* buffer hari masuk (disimpan eksplisit) */
  const [days, setDays] = useState<number[]>([])
  const [daysDirty, setDaysDirty] = useState(false)
  const [savingDays, setSavingDays] = useState(false)
  useEffect(() => {
    if (configQ.data && !daysDirty) setDays(configQ.data.schoolDays)
  }, [configQ.data, daysDirty])

  /* daftar libur — selalu sinkron dengan server */
  const [holidays, setHolidays] = useState<{ id?: number; date: string; name: string }[]>([])
  useEffect(() => {
    if (configQ.data) setHolidays(configQ.data.holidays)
  }, [configQ.data])
  const [newDate, setNewDate] = useState('')
  const [newName, setNewName] = useState('')
  const [busyHoliday, setBusyHoliday] = useState(false)

  const thisMonth = useMemo(() => toISODate().slice(0, 7), [])
  const holidayDates = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays])

  /* pratinjau hari efektif bulan ini */
  const preview = useMemo(() => {
    const [y, m] = thisMonth.split('-').map(Number)
    const last = new Date(y, m, 0).getDate()
    let effective = 0
    let off = 0
    for (let d = 1; d <= last; d++) {
      const iso = `${thisMonth}-${String(d).padStart(2, '0')}`
      const dow = new Date(y, m - 1, d).getDay()
      if (days.includes(dow) && !holidayDates.has(iso)) effective++
      else off++
    }
    return { effective, off }
  }, [thisMonth, days, holidayDates])

  function toggleDay(d: number) {
    setDaysDirty(true)
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)))
  }

  async function saveDays() {
    if (!days.length) {
      toast.info('Pilih minimal satu hari masuk sekolah')
      return
    }
    setSavingDays(true)
    try {
      await apiPut('/attendance/config', { schoolDays: days })
      setDaysDirty(false)
      queryClient.invalidateQueries({ queryKey: ['attendance-config'] })
      toast.success('Hari masuk sekolah tersimpan', {
        description: 'Absensi kini hanya bisa diinput pada hari-hari tersebut.',
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan')
    } finally {
      setSavingDays(false)
    }
  }

  async function pushHolidays(next: { date: string; name: string }[]) {
    setBusyHoliday(true)
    try {
      const res = await apiPut<AttendanceConfigResponse>('/attendance/config', { holidays: next })
      setHolidays(res.holidays)
      queryClient.invalidateQueries({ queryKey: ['attendance-config'] })
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan hari libur')
      return false
    } finally {
      setBusyHoliday(false)
    }
  }

  async function addHoliday() {
    const date = newDate.trim()
    const name = newName.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      toast.info('Pilih tanggal libur terlebih dahulu')
      return
    }
    if (!name) {
      toast.info('Tulis keterangan hari libur (mis. Kemerdekaan RI)')
      return
    }
    if (holidays.some((h) => h.date === date)) {
      toast.info('Tanggal tersebut sudah ada di daftar libur')
      return
    }
    const next = [...holidays, { date, name }].sort((a, b) => a.date.localeCompare(b.date))
    if (await pushHolidays(next)) {
      setNewDate('')
      setNewName('')
      toast.success('Hari libur ditambahkan', {
        description: `${formatDateIDLong(date)} — ${name}`,
      })
    }
  }

  async function removeHoliday(date: string) {
    const target = holidays.find((h) => h.date === date)
    const next = holidays.filter((h) => h.date !== date)
    if (await pushHolidays(next)) {
      toast.success('Hari libur dihapus', {
        description: target ? `${formatDateIDLong(date)} — ${target.name}` : undefined,
      })
    }
  }

  if (configQ.isPending) return <TableSkeleton rows={5} />

  return (
    <div className="space-y-4">
      {/* Hari masuk */}
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <CalendarCog className="h-4 w-4 text-cyan-600" />
          Hari Masuk Sekolah (Hari Efektif)
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Tentukan jumlah hari masuk per minggu. Guru hanya bisa menginput kehadiran pada hari-hari tersebut —
          kecuali tanggal yang terdaftar sebagai hari libur.
        </p>
        <div className="mt-3.5 flex flex-wrap gap-2">
          {DAY_LABELS.map((label, d) => {
            const active = days.includes(d)
            return (
              <button
                key={label}
                type="button"
                onClick={() => toggleDay(d)}
                aria-pressed={active}
                className={cn(
                  'h-11 w-[70px] rounded-xl text-sm font-bold transition-all',
                  active
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/25'
                    : 'border border-border bg-background text-slate-500 hover:bg-muted'
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDaysDirty(true)
              setDays([1, 2, 3, 4, 5])
            }}
            className="h-9 rounded-xl"
          >
            5 Hari (Sen–Jum)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDaysDirty(true)
              setDays([1, 2, 3, 4, 5, 6])
            }}
            className="h-9 rounded-xl"
          >
            6 Hari (Sen–Sab)
          </Button>
          <div className="flex-1" />
          <Button
            size="sm"
            onClick={saveDays}
            disabled={!daysDirty || savingDays}
            className="h-9 gap-1.5 rounded-xl bg-cyan-600 text-white shadow-lg shadow-cyan-600/25 hover:bg-cyan-700"
          >
            {savingDays ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Simpan Hari Masuk
          </Button>
        </div>
      </div>

      {/* Hari libur */}
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <CalendarX2 className="h-4 w-4 text-rose-500" />
          Hari Libur Nasional / Khusus
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Tanggal libur tidak dihitung sebagai hari efektif — kolomnya otomatis ditandai merah pada template &amp;
          hasil export daftar hadir, lengkap dengan keterangannya.
        </p>
        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row">
          <Input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="h-10 rounded-xl sm:w-[180px]"
            aria-label="Tanggal hari libur"
          />
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addHoliday()
            }}
            placeholder="Keterangan (mis. Kemerdekaan RI)"
            className="h-10 flex-1 rounded-xl"
          />
          <Button
            onClick={addHoliday}
            disabled={busyHoliday}
            className="h-10 gap-1.5 rounded-xl bg-cyan-600 text-white shadow-lg shadow-cyan-600/25 hover:bg-cyan-700"
          >
            {busyHoliday ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Tambah
          </Button>
        </div>

        <div className="mt-4 max-h-96 overflow-y-auto pr-1">
          {holidays.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              Belum ada hari libur terdaftar. Tambahkan libur nasional satu per satu — atau import file daftar hadir
              yang memuat keterangan libur, akan terdeteksi otomatis.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {holidays.map((h) => (
                <li
                  key={h.date}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-background px-3.5 py-2.5"
                >
                  <Badge className="shrink-0 rounded-lg bg-rose-100 px-2.5 py-1 font-mono text-[11px] font-bold text-rose-700">
                    {formatDateID(h.date)}
                  </Badge>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700" title={h.name}>
                    {h.name}
                  </span>
                  <button
                    onClick={() => removeHoliday(h.date)}
                    disabled={busyHoliday}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    aria-label={`Hapus libur ${h.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ringkasan bulan berjalan */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cyan-200 bg-cyan-50/60 p-4">
        <CalendarCheck className="h-4 w-4 text-emerald-600" />
        <p className="text-sm text-cyan-900">
          <b>{preview.effective} hari efektif</b> pada {monthLabel(thisMonth)} · {preview.off} hari libur / tidak
          masuk{daysDirty ? ' (belum disimpan)' : ''}.
        </p>
      </div>
    </div>
  )
}

/* ---------------- small local components ---------------- */

function StatusPillGroup({
  value,
  onChange,
  compact = false,
  disabled = false,
}: {
  value: AttendanceStatus
  onChange: (s: AttendanceStatus) => void
  compact?: boolean
  disabled?: boolean
}) {
  return (
    <div className={cn('flex gap-1.5', compact && 'grid grid-cols-4')}>
      {STATUS_OPTIONS.map((o) => {
        const active = value === o.key
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            disabled={disabled}
            aria-pressed={active}
            className={cn(
              'rounded-lg text-xs font-semibold transition-all duration-150',
              compact ? 'min-h-[42px] w-full py-2' : 'w-[76px] py-2',
              active ? o.active : o.inactive
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
