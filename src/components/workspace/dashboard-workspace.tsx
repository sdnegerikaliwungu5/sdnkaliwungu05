'use client'

import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Users,
  UsersRound,
  ClipboardCheck,
  PiggyBank,
  ArrowRight,
  Megaphone,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  UserPlus,
  TrendingUp,
  Wallet,
  GraduationCap,
  type LucideIcon,
  Download,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuthUI } from '@/lib/auth-store'
import { useFocusStore } from '@/lib/focus-store'
import { apiGet } from '@/lib/api'
import { downloadSheets } from '@/lib/transfer/xlsx'
import { MODULES, getModule, accessibleModules, canAccessModule, type ModuleKey } from '@/lib/modules'
import {
  getGreeting,
  formatDateIDLong,
  formatRupiahCompact,
  timeAgo,
  toISODate,
} from '@/lib/format'
import { StatRow } from '@/components/shared/stat-card'
import { ModuleLoading } from '@/components/shared/states'
import { DoodleUnderline, HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

interface DashboardResponse {
  school: {
    name: string
    academicYear: string
    semester: string
    principal: string
    ppdbOpen: boolean
    ppdbAnnounce: string | null
  }
  counts: { students: number; teachers: number; classes: number }
  classes: { id: number; name: string; level: number; studentCount: number }[]
  attendanceToday: {
    date: string
    total: number
    hadir: number
    sakit: number
    izin: number
    alpha: number
    filledClasses: string[]
    notFilledClasses: string[]
  }
  attendanceTrend: { date: string; rate: number; total: number }[]
  finance: { month: string; income: number; expense: number; balance: number }
  savings: { total: number; accounts: number }
  library: { books: number; copies: number; activeLoans: number; overdue: number }
  ppdb: { open: boolean; total: number; menunggu: number; diterima: number }
  announcements: { id: number; title: string; content: string; priority: string; author: string; date: string }[]
  grades: { completion: number; semester: string; academicYear: string }
}

interface FinanceResponse {
  series: { month: string; income: number; expense: number }[]
}

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
}
const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
}

/** ringkasan dashboard ke Excel (dashboard hanya menampilkan, jadi tidak ada impor) */
function exportSummary(d: DashboardResponse) {
  const a = d.attendanceToday
  downloadSheets(`ringkasan-sekolah-${a.date}.xlsx`, [
    {
      name: 'Ringkasan',
      rows: [
        ['Data', 'Nilai'],
        ['Sekolah', d.school.name],
        ['Tahun ajaran', `${d.school.academicYear} semester ${d.school.semester}`],
        ['Siswa', d.counts.students],
        ['Guru', d.counts.teachers],
        ['Rombel', d.counts.classes],
        ['Hadir hari ini', a.hadir],
        ['Sakit', a.sakit],
        ['Izin', a.izin],
        ['Alpha', a.alpha],
        ['Pemasukan bulan ini', d.finance.income],
        ['Pengeluaran bulan ini', d.finance.expense],
        ['Total tabungan', d.savings.total],
        ['Buku dipinjam', d.library.activeLoans],
        ['Pendaftar PPDB', d.ppdb.total],
        ['Kelengkapan nilai (%)', d.grades.completion],
      ],
    },
    { name: 'Rombel', rows: [['Kelas', 'Jumlah Siswa'], ...d.classes.map((c) => [c.name, c.studentCount])] },
  ]).catch(() => toast.error('Berkas gagal dibuat, coba lagi'))
}

export function DashboardWorkspace() {
  const { user, openWorkspace } = useAuthUI()
  const setClassFocus = useFocusStore((s) => s.setClassFocus)
  const firstName = user?.name?.split(' ')[0] ?? 'Pengguna'

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiGet<DashboardResponse>('/dashboard'),
  })

  const finance = useQuery({
    queryKey: ['dashboard-finance'],
    queryFn: () => apiGet<FinanceResponse>('/finance'),
  })

  if (isLoading || !data) return <ModuleLoading />

  const att = data.attendanceToday
  const attRate = att.total ? Math.round((att.hadir / att.total) * 100) : 0
  const trend = data.attendanceTrend.map((t) => ({
    ...t,
    label: new Date(t.date).toLocaleDateString('id-ID', { day: 'numeric', weekday: 'short' }),
  }))

  function goWithClass(module: ModuleKey, classId: number) {
    setClassFocus(module, classId)
    openWorkspace(module)
  }

  const classIdByName = (name: string) => data.classes.find((c) => c.name === name)?.id
  const can = (k: string) => canAccessModule(user?.allowedModules, k)

  const tasks: {
    icon: LucideIcon
    text: string
    done: boolean
    action?: () => void
    actionLabel?: string
    chip: string
  }[] = [
    ...(can('attendance') && att.notFilledClasses.length > 0
      ? [
          {
            icon: ClipboardCheck,
            text: `${att.notFilledClasses.length} kelas belum diabsen hari ini (${att.notFilledClasses.join(', ')})`,
            done: false,
            action: () => goWithClass('attendance', classIdByName(att.notFilledClasses[0]) ?? 0),
            actionLabel: 'Isi absensi',
            chip: 'bg-cyan-100 text-cyan-700',
          },
        ]
      : [
          {
            icon: CheckCircle2,
            text: 'Semua kelas sudah diabsen hari ini. Kerja bagus!',
            done: true,
            chip: 'bg-emerald-100 text-emerald-700',
          },
        ]),
    ...(can('grades')
      ? [
          {
            icon: GraduationCap,
            text: `Kelengkapan nilai semester ${data.grades.semester}: ${data.grades.completion}%`,
            done: data.grades.completion >= 95,
            action: () => openWorkspace('grades'),
            actionLabel: 'Lengkapi nilai',
            chip: 'bg-green-100 text-green-700',
          },
        ]
      : []),
    ...(can('library') && data.library.overdue > 0
      ? [
          {
            icon: BookOpen,
            text: `${data.library.overdue} peminjaman buku melewati batas waktu`,
            done: false,
            action: () => openWorkspace('library'),
            actionLabel: 'Cek peminjaman',
            chip: 'bg-indigo-100 text-indigo-700',
          },
        ]
      : []),
    ...(can('ppdb') && data.ppdb.open && data.ppdb.menunggu > 0
      ? [
          {
            icon: UserPlus,
            text: `${data.ppdb.menunggu} pendaftar PPDB menunggu verifikasi`,
            done: false,
            action: () => openWorkspace('ppdb'),
            actionLabel: 'Verifikasi',
            chip: 'bg-sky-100 text-sky-700',
          },
        ]
      : []),
  ]

  // hanya modul yang boleh dibuka akun ini (hak akses operator/admin)
  const modulesForGrid = accessibleModules(user?.allowedModules).filter((m) => m.key !== 'dashboard')

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
      {/* Greeting */}
      <motion.div variants={item} className="relative">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {getGreeting()}, {firstName} 👋
        </h1>
        <div className="mt-1">
          <DoodleUnderline color="#617CD1" width="180px" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="text-sm text-muted-foreground sm:text-base">
            {formatDateIDLong(new Date())} · {data.school.name}
          </p>
          <HandwrittenText className="text-base font-semibold text-warm-deep -rotate-1">
            semangat hari ini~ ✏️
          </HandwrittenText>
          <button
            type="button"
            onClick={() => exportSummary(data)}
            className="ml-auto flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm text-slate-600 hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            Ekspor Ringkasan
          </button>
        </div>
      </motion.div>

      {/* PPDB banner */}
      {data.school.ppdbOpen && data.school.ppdbAnnounce && (
        <motion.button
          variants={item}
          onClick={() => openWorkspace('ppdb')}
          className="group flex w-full items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
            <UserPlus className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-sky-800">PPDB Dibuka — {data.ppdb.total} pendaftar</span>
            <span className="mt-0.5 line-clamp-1 block text-xs text-sky-700/80">{data.school.ppdbAnnounce}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-sky-500 transition-transform group-hover:translate-x-1" />
        </motion.button>
      )}

      {/* Stats */}
      <motion.div variants={item}>
        <StatRow
          items={[
            { label: 'Siswa Aktif', value: data.counts.students, sub: `${data.counts.classes} kelas`, icon: Users, chip: 'bg-blue-100 text-blue-700', onClick: () => openWorkspace('students') },
            { label: 'Guru & Pegawai', value: data.counts.teachers, sub: 'tenaga pendidik', icon: UsersRound, chip: 'bg-teal-100 text-teal-700', onClick: () => openWorkspace('teachers') },
            { label: 'Kehadiran Hari Ini', value: `${attRate}%`, sub: att.total ? `${att.hadir}/${att.total} siswa hadir` : 'belum ada data absensi', icon: ClipboardCheck, chip: attRate >= 90 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700', onClick: () => openWorkspace('attendance') },
            { label: 'Saldo Tabungan', value: formatRupiahCompact(data.savings.total), sub: `${data.savings.accounts} siswa menabung`, icon: PiggyBank, chip: 'bg-amber-100 text-amber-700', onClick: () => openWorkspace('savings') },
          ]}
        />
      </motion.div>

      {/* Main grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Attendance trend */}
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Tren Kehadiran</h2>
              <p className="text-xs text-muted-foreground">7 hari sekolah terakhir</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
                % kehadiran
              </span>
              <button
                onClick={() => openWorkspace('attendance')}
                className="flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700"
              >
                Absensi <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="attGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#617CD1" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#617CD1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  cursor={{ stroke: '#c7d0ea', strokeDasharray: 4 }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e5e8f1',
                    boxShadow: '0 8px 24px -12px rgba(30,41,59,0.2)',
                    fontSize: 12,
                  }}
                  formatter={(v) => [`${v}% hadir`, 'Kehadiran']}
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#617CD1"
                  strokeWidth={2.5}
                  fill="url(#attGradient)"
                  dot={{ r: 3, fill: '#617CD1', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {/* today breakdown */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              { label: 'Hadir', value: att.hadir, cls: 'bg-emerald-50 text-emerald-700' },
              { label: 'Sakit', value: att.sakit, cls: 'bg-amber-50 text-amber-700' },
              { label: 'Izin', value: att.izin, cls: 'bg-sky-50 text-sky-700' },
              { label: 'Alpha', value: att.alpha, cls: 'bg-rose-50 text-rose-700' },
            ].map((s) => (
              <div key={s.label} className={cn('rounded-xl px-3 py-2 text-center', s.cls)}>
                <p className="text-lg font-bold leading-tight">{s.value}</p>
                <p className="text-[11px] font-medium opacity-80">{s.label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Tasks */}
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Perlu Perhatian</h2>
              <p className="text-xs text-muted-foreground">ringkasan tugas sekolah</p>
            </div>
            <HandwrittenText className="text-sm text-warm-deep -rotate-1">jangan lupa ya~</HandwrittenText>
          </div>
          <div className="space-y-2.5">
            {tasks.slice(0, 5).map((t, i) => {
              const Icon = t.icon
              const inner = (
                <>
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', t.chip)}>
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium leading-snug text-slate-700">{t.text}</span>
                    {t.actionLabel && (
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-brand-600">
                        {t.actionLabel} <ArrowRight className="h-3 w-3" />
                      </span>
                    )}
                  </span>
                  {t.done && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />}
                </>
              )
              return t.action ? (
                <button
                  key={i}
                  onClick={t.action}
                  className="flex w-full items-start gap-3 rounded-xl border border-border/60 bg-background/60 p-3 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40"
                >
                  {inner}
                </button>
              ) : (
                <div key={i} className="flex items-start gap-3 rounded-xl border border-border/60 bg-background/60 p-3">
                  {inner}
                </div>
              )
            })}
          </div>
        </motion.div>
      </div>

      {/* Second grid: finance + announcements */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Finance */}
        <motion.button
          variants={item}
          onClick={() => openWorkspace('finance')}
          className="group rounded-2xl border border-border/80 bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Keuangan Bulan Ini</h2>
              <p className="text-xs text-muted-foreground">
                {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Wallet className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <TrendingUp className="h-3 w-3" /> Pemasukan
              </p>
              <p className="mt-1 text-sm font-bold text-emerald-800 sm:text-base">
                {formatRupiahCompact(data.finance.income)}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <p className="text-[11px] font-medium text-rose-700">Pengeluaran</p>
              <p className="mt-1 text-sm font-bold text-rose-800 sm:text-base">
                {formatRupiahCompact(data.finance.expense)}
              </p>
            </div>
            <div className="rounded-xl bg-brand-50 p-3">
              <p className="text-[11px] font-medium text-brand-700">Saldo</p>
              <p className="mt-1 text-sm font-bold text-brand-800 sm:text-base">
                {formatRupiahCompact(data.finance.balance)}
              </p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-brand-600">
            Buku kas sekolah <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </p>
        </motion.button>

        {/* Announcements */}
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Pengumuman Terbaru</h2>
              <p className="text-xs text-muted-foreground">kabar warga sekolah</p>
            </div>
            <button
              onClick={() => openWorkspace('announcements')}
              className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Semua <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            {data.announcements.map((a) => (
              <button
                key={a.id}
                onClick={() => openWorkspace('announcements')}
                className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-muted/60"
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                    a.priority === 'penting'
                      ? 'bg-rose-100 text-rose-600'
                      : a.priority === 'info'
                        ? 'bg-sky-100 text-sky-600'
                        : 'bg-fuchsia-100 text-fuchsia-600'
                  )}
                >
                  <Megaphone className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 block text-[13px] font-semibold text-slate-800">{a.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {a.author} · {timeAgo(a.date)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Module grid (launcher heritage) */}
      <motion.div variants={item}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">Semua Modul</h2>
          <span className="font-hand text-sm text-brand-500 -rotate-1">langsung klik ya!</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {modulesForGrid.map((m) => {
            const Icon = m.icon
            return (
              <button
                key={m.key}
                onClick={() => openWorkspace(m.key)}
                className={cn(
                  'group flex flex-col items-start gap-2.5 rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-transparent hover:shadow-lg',
                  m.hover
                )}
              >
                <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl shadow-sm', m.chip)}>
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-800">{m.name}</span>
                  <span className="mt-0.5 line-clamp-1 block text-[11px] text-muted-foreground">{m.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
      </motion.div>
    </motion.div>
  )
}
