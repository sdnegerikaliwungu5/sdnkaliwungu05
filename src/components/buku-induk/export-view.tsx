'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Download,
  FileSpreadsheet,
  FileText,
  Users,
  GraduationCap,
  UserMinus,
  Loader2,
  Table2,
  BookUser,
  CheckCircle2,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, qs } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { BukuStudent, ExportData } from '@/components/buku-induk/types'
import { buildStudentsExport, buildBukuIndukRecap, downloadWorkbook } from '@/lib/excel-io'
import { generateBukuIndukPdf } from '@/lib/buku-induk-pdf'

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

interface YearsResponse {
  graduateYears: number[]
  transferYears: number[]
}

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
}
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

type StatusKey = 'Aktif' | 'Lulus' | 'Mutasi'

export function ExportView() {
  const [status, setStatus] = useState<StatusKey>('Aktif')
  const [classId, setClassId] = useState('all')
  const [year, setYear] = useState('all')
  const [busy, setBusy] = useState<string | null>(null)

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const yearsQ = useQuery({ queryKey: ['student-years'], queryFn: () => apiGet<YearsResponse>('/students/years') })

  const years = useMemo(() => {
    if (status === 'Lulus') return yearsQ.data?.graduateYears ?? []
    if (status === 'Mutasi') return yearsQ.data?.transferYears ?? []
    return []
  }, [status, yearsQ.data])

  const yearLabel = status === 'Lulus' ? 'Tahun Lulus' : 'Tahun Mutasi'

  const filterDesc = useMemo(() => {
    if (status === 'Aktif') {
      const cls = classesQ.data?.find((c) => String(c.id) === classId)
      return cls ? `Kelas ${cls.name}` : 'semua kelas'
    }
    return year !== 'all' ? `${yearLabel} ${year}` : `semua ${yearLabel.toLowerCase()}`
  }, [status, classId, year, classesQ.data, yearLabel])

  async function fetchFiltered(): Promise<BukuStudent[]> {
    const params = qs({ status, classId: status === 'Aktif' ? classId : 'all', year, all: 1 })
    const res = await apiGet<{ data: BukuStudent[] }>(`/students${params}`)
    return res.data
  }

  async function handleExportStudents() {
    setBusy('students')
    try {
      const students = await fetchFiltered()
      if (!students.length) {
        toast.info('Tidak ada siswa pada filter ini')
        return
      }
      const wb = buildStudentsExport(students)
      await downloadWorkbook(wb, `data-siswa-${status.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success('Export Excel berhasil', {
        description: `${students.length} siswa ${status.toLowerCase()}${status === 'Lulus' ? ' — termasuk tahun lulus & sekolah lanjutan' : ''}.`,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export gagal')
    } finally {
      setBusy(null)
    }
  }

  async function fetchFull(): Promise<ExportData> {
    const params = qs({ status, classId: status === 'Aktif' ? classId : 'all', year })
    return apiGet<ExportData>(`/buku-induk/export${params}`)
  }

  async function handleExportRecap() {
    setBusy('recap')
    try {
      const data = await fetchFull()
      if (!data.students.length) {
        toast.info('Tidak ada siswa pada filter ini')
        return
      }
      const wb = buildBukuIndukRecap(data)
      await downloadWorkbook(wb, `rekap-buku-induk-${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success('Rekap Excel berhasil', {
        description: `${data.students.length} siswa — satu baris per siswa, urut NIS.`,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export gagal')
    } finally {
      setBusy(null)
    }
  }

  async function handleExportPdf() {
    setBusy('pdf')
    try {
      const data = await fetchFull()
      if (!data.students.length) {
        toast.info('Tidak ada siswa pada filter ini')
        return
      }
      await generateBukuIndukPdf(data)
      toast.success('PDF Buku Induk Lengkap berhasil', {
        description: `${data.students.length} siswa — biodata + riwayat akademik per semester.`,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export PDF gagal')
    } finally {
      setBusy(null)
    }
  }

  const STATUS_TABS: { key: StatusKey; label: string; icon: React.ElementType; cls: string }[] = [
    { key: 'Aktif', label: 'Siswa Aktif', icon: Users, cls: 'bg-blue-600 shadow-blue-600/25' },
    { key: 'Lulus', label: 'Siswa Lulus', icon: GraduationCap, cls: 'bg-amber-600 shadow-amber-600/25' },
    { key: 'Mutasi', label: 'Siswa Mutasi', icon: UserMinus, cls: 'bg-slate-600 shadow-slate-600/25' },
  ]

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
          <Download className="h-5 w-5 text-brand-600" /> Export Data
        </h2>
        <p className="text-xs text-muted-foreground">
          Pilih status dan filter — lalu unduh Excel data, rekap Buku Induk, atau PDF lengkap.
        </p>
      </div>

      {/* Pilih status */}
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <p className="mb-2.5 text-sm font-semibold text-slate-700">Status Siswa:</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih status export">
          {STATUS_TABS.map((t) => {
            const Icon = t.icon
            const active = status === t.key
            return (
              <button
                key={t.key}
                onClick={() => {
                  setStatus(t.key)
                  setClassId('all')
                  setYear('all')
                }}
                aria-pressed={active}
                className={cn(
                  'flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-all',
                  active
                    ? `${t.cls} text-white shadow-md`
                    : 'border border-border bg-background text-slate-600 hover:bg-muted hover:text-slate-800'
                )}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            )
          })}
        </div>

        {/* Filter sesuai status */}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {status === 'Aktif' && (
            <>
              <span className="text-xs font-medium text-muted-foreground">Filter kelas:</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setClassId('all')}
                  className={cn(
                    'h-8 rounded-lg px-3 text-xs font-medium transition-all',
                    classId === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'border border-border bg-background text-slate-600 hover:bg-muted'
                  )}
                >
                  Semua
                </button>
                {classesQ.data?.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setClassId(String(c.id))}
                    className={cn(
                      'h-8 rounded-lg px-3 text-xs font-medium transition-all',
                      classId === String(c.id) ? 'bg-blue-600 text-white shadow-sm' : 'border border-border bg-background text-slate-600 hover:bg-muted'
                    )}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </>
          )}
          {(status === 'Lulus' || status === 'Mutasi') && years.length > 0 && (
            <>
              <span className="text-xs font-medium text-muted-foreground">Filter {yearLabel.toLowerCase()}:</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setYear('all')}
                  className={cn(
                    'h-8 rounded-lg px-3 text-xs font-medium transition-all',
                    year === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'border border-border bg-background text-slate-600 hover:bg-muted'
                  )}
                >
                  Semua
                </button>
                {years.map((y) => (
                  <button
                    key={y}
                    onClick={() => setYear(String(y))}
                    className={cn(
                      'h-8 rounded-lg px-3 text-xs font-medium transition-all',
                      year === String(y) ? 'bg-blue-600 text-white shadow-sm' : 'border border-border bg-background text-slate-600 hover:bg-muted'
                    )}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </>
          )}
          {(status === 'Lulus' || status === 'Mutasi') && years.length === 0 && (
            <p className="text-xs text-muted-foreground">Belum ada data tahun pada status ini.</p>
          )}
        </div>

        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-brand-50/70 px-3 py-2 text-xs text-brand-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Akan diekspor: siswa berstatus <b>&nbsp;{status}&nbsp;</b> — {filterDesc}.
        </p>
      </motion.div>

      {/* Pilihan format */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div variants={item} className="flex flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <FileSpreadsheet className="h-5 w-5" />
          </span>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">Excel Data Siswa</h3>
          <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
            Tabel data siswa sesuai filter{status === 'Lulus' ? ' — menyertakan tahun lulus & sekolah lanjutan' : ''}. Cocok untuk arsip & olah lanjut.
          </p>
          <Button
            onClick={handleExportStudents}
            disabled={busy !== null}
            className="mt-4 h-10 gap-1.5 rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700"
          >
            {busy === 'students' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Unduh Excel Data
          </Button>
        </motion.div>

        <motion.div variants={item} className="flex flex-col rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/60 to-orange-50/40 p-5 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <BookUser className="h-5 w-5" />
          </span>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">Buku Induk Lengkap — PDF</h3>
          <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
            A4 potret siap cetak — sampul resmi, kop surat sekolah, pas foto 3×4, biodata bertanda
            tangan kepala sekolah, riwayat akademik per semester, urut NIS.
          </p>
          <Button
            onClick={handleExportPdf}
            disabled={busy !== null}
            className="mt-4 h-10 gap-1.5 rounded-xl bg-amber-600 text-white shadow-lg shadow-amber-600/25 hover:bg-amber-700"
          >
            {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Unduh PDF Lengkap
          </Button>
        </motion.div>

        <motion.div variants={item} className="flex flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <Table2 className="h-5 w-5" />
          </span>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">Buku Induk Lengkap — Excel Rekap</h3>
          <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
            Rekap tabel: satu baris per siswa dengan kolom data yang jelas — bukan tata letak halaman PDF yang berulang.
          </p>
          <Button
            onClick={handleExportRecap}
            disabled={busy !== null}
            className="mt-4 h-10 gap-1.5 rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700"
          >
            {busy === 'recap' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Unduh Excel Rekap
          </Button>
        </motion.div>
      </div>
    </motion.div>
  )
}
