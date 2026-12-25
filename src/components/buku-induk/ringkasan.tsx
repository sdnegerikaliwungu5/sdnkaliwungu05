'use client'

import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Users,
  Mars,
  Venus,
  GraduationCap,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  UserMinus,
  AlertTriangle,
  Settings2,
  BookOpen,
} from 'lucide-react'
import { apiGet } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { StatRow } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'

interface SummaryResponse {
  academicYear: string
  semester: string
  totalAktif: number
  aktifL: number
  aktifP: number
  lulusTahunLalu: { year: number; count: number }
  totalLulus: number
  totalMutasi: number
  classes: { id: number; name: string; level: number; homeroomTeacher: string | null; studentCount: number }[]
  subjects: { id: number; name: string; category: string; levels: number[]; order: number; tpCount: number; gradeCount: number }[]
}

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
}
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

export function RingkasanView({
  onOpenStudents,
  onOpenLulus,
}: {
  onOpenStudents: () => void
  onOpenLulus: () => void
}) {
  const summaryQ = useQuery({
    queryKey: ['buku-summary'],
    queryFn: () => apiGet<SummaryResponse>('/buku-induk/summary'),
  })

  const data = summaryQ.data

  const nextYear = data ? `${Number(data.academicYear.split('/')[0]) + 1}/${Number(data.academicYear.split('/')[1]) + 1}` : ''

  const { openWorkspace, user } = useAuthUI()

  if (summaryQ.isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-muted/70" />
          ))}
        </div>
        <div className="h-40 animate-pulse rounded-2xl bg-muted/70" />
      </div>
    )
  }

  if (summaryQ.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
        <p className="mt-2 text-sm font-semibold text-rose-800">Gagal memuat ringkasan</p>
        <Button variant="outline" size="sm" className="mt-3 rounded-xl" onClick={() => summaryQ.refetch()}>
          Coba lagi
        </Button>
      </div>
    )
  }

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      {/* Statistik utama */}
      <motion.div variants={item}>
        <StatRow
          items={[
            { label: 'Siswa Aktif', value: data.totalAktif, sub: `TA ${data.academicYear}`, icon: Users, chip: 'bg-blue-100 text-blue-700', onClick: onOpenStudents },
            { label: 'Aktif Laki-laki', value: data.aktifL, sub: 'siswa', icon: Mars, chip: 'bg-sky-100 text-sky-700', onClick: onOpenStudents },
            { label: 'Aktif Perempuan', value: data.aktifP, sub: 'siswa', icon: Venus, chip: 'bg-pink-100 text-pink-700', onClick: onOpenStudents },
            {
              label: `Lulusan ${data.lulusTahunLalu.year}`,
              value: data.lulusTahunLalu.count,
              sub: 'tahun sebelumnya',
              icon: GraduationCap,
              chip: 'bg-amber-100 text-amber-700',
              onClick: onOpenLulus,
            },
          ]}
        />
      </motion.div>

      {/* Info strip */}
      <motion.div variants={item} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <GraduationCap className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Total Seluruh Lulusan</p>
            <p className="text-lg font-bold leading-tight text-slate-900">{data.totalLulus}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <UserMinus className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Total Siswa Mutasi</p>
            <p className="text-lg font-bold leading-tight text-slate-900">{data.totalMutasi}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 shadow-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <CalendarClock className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-xs text-brand-700/80">Tahun Pelajaran Berjalan</p>
            <p className="text-lg font-bold leading-tight text-brand-800">
              {data.academicYear} <span className="text-sm font-medium">· Smt {data.semester}</span>
            </p>
          </div>
        </div>
      </motion.div>

      {/* Per kelas */}
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Siswa Aktif per Kelas</h2>
            <p className="text-xs text-muted-foreground">jumlah siswa berstatus aktif di tiap rombel</p>
          </div>
          <button onClick={onOpenStudents} className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700">
            Data Siswa <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {data.classes.map((c) => (
            <button
              key={c.id}
              onClick={onOpenStudents}
              className="group rounded-xl border border-border/70 bg-background/60 p-3 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800">Kelas {c.name}</span>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 group-hover:bg-white">
                  {c.studentCount}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{c.homeroomTeacher ?? '—'}</p>
            </button>
          ))}
        </div>
      </motion.div>

      {/* Petunjuk: mata pelajaran kini dikelola lewat modul Jadwal Pelajaran */}
      <motion.div variants={item} className="rounded-2xl border border-green-200/80 bg-green-50/50 p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-green-700 shadow-sm">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">Mata pelajaran dikelola di modul Jadwal Pelajaran</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Tambah, ubah nama, urutkan, dan atur mapel per rombel — semuanya kini cukup dari satu tempat, tanpa perlu membuka Buku Induk atau modul Nilai.
            </p>
          </div>
          {user?.role !== 'guru' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => openWorkspace('schedule')}
              className="h-9 shrink-0 gap-1.5 rounded-xl border-green-300 bg-white/70 text-green-700 hover:bg-green-50"
            >
              <CalendarDays className="h-4 w-4" />
              Buka Jadwal Pelajaran
            </Button>
          )}
        </div>
      </motion.div>

      {/* Petunjuk: lanjut TA kini ada di Pengaturan */}
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-sm">
            <Settings2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">
              {data.semester === '1' ? 'Akhir semester? Lanjutkan ke Semester 2' : `Akhir tahun ajaran? Lanjutkan ke TA ${nextYear}`}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Naik kelas & kelulusan kelas 6 kini dikelola lewat <b>Pengaturan</b> — dilengkapi konfirmasi ketik agar aman.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openWorkspace('settings')}
            className="h-9 shrink-0 gap-1.5 rounded-xl border-amber-300 bg-amber-50/60 text-amber-700 hover:bg-amber-50"
          >
            <Settings2 className="h-4 w-4" />
            Buka Pengaturan
          </Button>
        </div>
      </motion.div>
    </motion.div>
  )
}
