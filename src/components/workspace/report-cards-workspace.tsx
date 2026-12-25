'use client'

import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  Eye,
  Loader2,
  Printer,
  Save,
  Scale,
  TrendingUp,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPatch, apiPost, qs } from '@/lib/api'
import { avatarColor, formatDateIDLong, getInitials } from '@/lib/format'
import {
  DEFAULT_WEIGHTS,
  DEFAULT_PREDICATES,
  validPredicates,
  type PredicateThresholds,
  type RaporPeriod,
  type RaporWeights,
  faseOfLevel,
} from '@/lib/grade-math'
import { PageHeader } from '@/components/shared/page-header'
import { DataTransfer } from '@/components/shared/data-transfer'
import { downloadSheets } from '@/lib/transfer/xlsx'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

interface RaporSubject {
  subject: string
  category: string
  tpCount: number
  tpFilled: number
  rataTp: number | null
  sts: number | null
  sas: number | null
  final: number | null
  uraian: string
}

interface RaporStudent {
  id: number
  nis: string
  nisn: string | null
  name: string
  gender: string
  birthPlace: string | null
  birthDate: string | null
  subjects: RaporSubject[]
  average: number | null
  attendance: { sakit: number; izin: number; alpha: number }
  waliNote: string
  decision: { result: string | null; decisionDate: string }
}

interface RaporSchool {
  name: string
  address: string | null
  district: string | null
  city: string | null
  province: string | null
  phone: string | null
  principal: string | null
  principalNip: string | null
  npsn: string | null
}

interface ReportResponse {
  school: RaporSchool | null
  classroom: { name: string; level: number; homeroomTeacher: string; homeroomNip: string | null }
  semester: string
  academicYear: string
  period: RaporPeriod
  weights: RaporWeights
  predicates: PredicateThresholds
  students: RaporStudent[]
}

/** bentuk respons /api/report-cards/config */
interface RaporConfigResponse extends RaporWeights {
  predicates: PredicateThresholds
}

/** format batas predikat tanpa desimal nol (90 → "90", 87.5 → "87,5") */
function fmtBound(v: number): string {
  return String(Math.round(v * 10) / 10).replace('.', ',')
}

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

interface SchoolSettings {
  semester: string
  academicYear: string
}

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

const DECISION_LABEL: Record<string, string> = {
  naik: 'Naik Kelas',
  tinggal: 'Tinggal Kelas',
  lulus: 'Lulus',
  'tidak-lulus': 'Tidak Lulus',
}

function decisionBadgeClass(result: string): string {
  if (result === 'naik') return 'bg-green-100 text-green-700'
  if (result === 'lulus') return 'bg-emerald-100 text-emerald-700'
  if (result === 'tinggal') return 'bg-amber-100 text-amber-700'
  return 'bg-red-100 text-red-700'
}

function gradeBadgeClass(v: number | null): string {
  if (v === null) return 'bg-slate-100 text-slate-400'
  if (v >= 85) return 'bg-green-100 text-green-700'
  if (v >= 70) return 'bg-blue-100 text-blue-700'
  if (v >= 60) return 'bg-amber-100 text-amber-700'
  return 'bg-red-100 text-red-700'
}

/* ---------------- workspace ---------------- */

export function ReportCardsWorkspace() {
  const [classId, setClassId] = useState('')
  const [period, setPeriod] = useState<RaporPeriod>('akhir')
  const [selected, setSelected] = useState<RaporStudent | null>(null)
  const [printJob, setPrintJob] = useState<
    { mode: 'single'; student: RaporStudent } | { mode: 'all' } | null
  >(null)
  const [weightsOpen, setWeightsOpen] = useState(false)
  const [decisionOpen, setDecisionOpen] = useState(false)

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const settingsQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolSettings>('/settings'),
  })

  const semester = settingsQ.data?.semester ?? '1'
  const academicYear = settingsQ.data?.academicYear ?? '2025/2026'

  // default ke kelas pertama saat belum memilih (turunan render, tanpa efek)
  const effectiveClassId =
    classId || (classesQ.data?.length ? String(classesQ.data[0].id) : '')

  const reportQ = useQuery({
    queryKey: ['report-cards', effectiveClassId, semester, academicYear, period],
    queryFn: () =>
      apiGet<ReportResponse>(
        `/report-cards${qs({ classId: effectiveClassId, semester, year: academicYear, period })}`
      ),
    enabled: !!effectiveClassId,
  })

  const data = reportQ.data
  const students = data?.students ?? []
  const activeClass = classesQ.data?.find((c) => String(c.id) === effectiveClassId)

  /** jumlah mapel yang harus terisi (dari siswa dengan nilai terbanyak) */
  const totalSubjects = useMemo(
    () => students.reduce((max, s) => Math.max(max, s.subjects.length), 0),
    [students]
  )

  const stats = useMemo(() => {
    const averages = students.map((s) => s.average).filter((v): v is number => v !== null)
    const avg = averages.length ? Math.round(averages.reduce((a, b) => a + b, 0) / averages.length) : null
    const complete = students.filter(
      (s) => totalSubjects > 0 && s.subjects.length > 0 && s.subjects.every((x) => x.final !== null)
    ).length
    const best = averages.length ? Math.max(...averages) : null
    const decided = students.filter((s) => s.decision.result).length
    return { total: students.length, avg, complete, best, decided }
  }, [students, totalSubjects])

  /* ---- print: overlay khusus agar hasil cetak bersih ----
     mode "single" = satu rapor; mode "all" = SEMUA rapor kelas terpilih
     (tiap rapor mulai di halaman baru — cocok untuk disimpan sebagai PDF) */

  function handlePrint(student: RaporStudent) {
    setPrintJob({ mode: 'single', student })
  }

  function handlePrintAll() {
    if (!students.length) {
      toast.error('Belum ada siswa di kelas ini')
      return
    }
    setPrintJob({ mode: 'all' })
  }

  useEffect(() => {
    if (!printJob) return
    const bulk = printJob.mode === 'all'
    const style = document.createElement('style')
    style.textContent = [
      '@media print {',
      '  @page { size: A4; margin: 11mm 12mm 16mm 12mm; }',
      '  html, body { overflow: visible !important; height: auto !important; background: #fff !important; }',
      '  body * { visibility: hidden !important; }',
      '  #rapor-print, #rapor-print * { visibility: visible !important; }',
      '  #rapor-print {',
      '    position: absolute !important;',
      '    left: 0 !important; top: 0 !important;',
      '    width: 100% !important;',
      '    max-width: 100% !important;',
      '    overflow: visible !important;',
      '    background: #fff !important;',
      '  }',
      '  #rapor-print .rapor-sheet { box-shadow: none !important; border-radius: 0 !important; border: none !important; padding: 0 !important; }',
      '  #rapor-print tr, #rapor-print .avoid-break { break-inside: avoid; page-break-inside: avoid; }',
      '  #rapor-print .rapor-print-footer { display: block !important; position: fixed; left: 0; right: 0; bottom: 3mm; border-top: 1px solid #cbd5e1; padding-top: 1.2mm; margin: 0; }',
      // mode kelas: tiap rapor di halaman baru + footer identitas ikut mengalir
      // di akhir rapornya masing-masing (tidak tumpang tindih antar siswa)
      '  #rapor-print.rapor-bulk .rapor-sheet { break-after: page; page-break-after: always; }',
      '  #rapor-print.rapor-bulk .rapor-sheet:last-child { break-after: auto; page-break-after: auto; }',
      '  #rapor-print.rapor-bulk .rapor-print-footer { position: static !important; margin-top: 3mm; }',
      '  #rapor-print.rapor-bulk .rapor-doc { padding: 0 0 10mm 0; }',
      '}',
    ].join('\n')
    document.head.appendChild(style)
    const t = setTimeout(() => {
      try {
        window.print()
      } catch {
        // beberapa lingkungan headless tidak mendukung print — abaikan
      }
      setPrintJob(null)
    }, bulk ? 600 : 250)
    return () => {
      clearTimeout(t)
      style.remove()
    }
  }, [printJob])

  const semesterLabel = `${semester} (${semester === '1' ? 'Ganjil' : 'Genap'})`
  const isLevel6 = activeClass?.level === 6

  return (
    <div>
      <PageHeader moduleKey="report-cards" subtitle="Cetak rapor tengah & akhir semester">
        <DataTransfer
          entity="rapor-notes"
          label="Rekap"
          params={{ semester: data?.semester ?? semester, year: data?.academicYear ?? academicYear }}
          onExport={() => {
            if (!data?.students.length) {
              toast.error('Belum ada data rapor untuk diekspor')
              return
            }
            const subjects = [...new Set(data.students.flatMap((st) => st.subjects.map((x) => x.subject)))]
            downloadSheets(`rekap-rapor-${data.classroom.name}-semester-${data.semester}.xlsx`, [
              {
                name: 'Rekap Rapor',
                rows: [
                  ['NIS', 'Nama', ...subjects, 'Rata-rata', 'Sakit', 'Izin', 'Alpha', 'Catatan Wali Kelas'],
                  ...data.students.map((st) => [
                    st.nis,
                    st.name,
                    ...subjects.map((name) => st.subjects.find((x) => x.subject === name)?.final ?? ''),
                    st.average ?? '',
                    st.attendance.sakit,
                    st.attendance.izin,
                    st.attendance.alpha,
                    st.waliNote,
                  ]),
                ],
              },
            ])
          }}
        />
        <Button
          size="sm"
          onClick={handlePrintAll}
          disabled={!students.length}
          title="Cetak / simpan PDF semua rapor kelas terpilih — tiap rapor di halaman tersendiri"
          className="h-9 gap-1.5 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/20 transition-all hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-xl hover:shadow-violet-600/30"
        >
          <Printer className="h-4 w-4" />
          <span className="hidden sm:inline">Cetak Kelas ({students.length})</span>
          <span className="sm:hidden">Cetak Kelas</span>
        </Button>
      </PageHeader>

      {/* Stats */}
      <StatRow
        items={[
          {
            label: 'Jumlah Siswa',
            value: stats.total,
            sub: `kelas ${activeClass?.name ?? '…'} · semester ${semester}`,
            icon: Users,
            chip: 'bg-violet-100 text-violet-700',
          },
          {
            label: 'Rata-rata Kelas',
            value: stats.avg ?? '–',
            sub: `bobot LM ${data?.weights.lm ?? DEFAULT_WEIGHTS.lm} · ASTS ${data?.weights.asts ?? DEFAULT_WEIGHTS.asts} · ASAS ${data?.weights.asas ?? DEFAULT_WEIGHTS.asas}`,
            icon: TrendingUp,
            chip: 'bg-green-100 text-green-700',
          },
          {
            label: 'Rapor Lengkap',
            value: `${stats.complete}/${stats.total}`,
            sub: `${totalSubjects} mata pelajaran`,
            icon: Award,
            chip: 'bg-blue-100 text-blue-700',
          },
          semester === '2'
            ? {
                label: 'Keputusan Tercatat',
                value: `${stats.decided}/${stats.total}`,
                sub: isLevel6 ? 'lulus / tidak lulus' : 'naik / tinggal kelas',
                icon: BadgeCheck,
                chip: 'bg-emerald-100 text-emerald-700',
              }
            : {
                label: 'Nilai Tertinggi',
                value: stats.best ?? '–',
                sub: 'rata-rata rapor tertinggi',
                icon: CheckCircle2,
                chip: 'bg-emerald-100 text-emerald-700',
              },
        ]}
      />

      {/* Filter bar + periode */}
      <div className="mb-4 space-y-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Select value={effectiveClassId || undefined} onValueChange={setClassId}>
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

          {/* Toggle periode: tengah / akhir semester */}
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div
              className="flex rounded-xl border border-violet-200 bg-violet-50/50 p-0.5"
              role="group"
              aria-label="Pilih periode rapor"
            >
              {(
                [
                  { key: 'tengah', label: 'Tengah Semester' },
                  { key: 'akhir', label: 'Akhir Semester' },
                ] as const
              ).map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  aria-pressed={period === p.key}
                  className={cn(
                    'h-9 rounded-[10px] px-3.5 text-xs font-semibold transition-all',
                    period === p.key
                      ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25'
                      : 'text-violet-700 hover:bg-violet-100'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <p className="hidden text-[11px] leading-snug text-muted-foreground lg:block">
              {period === 'tengah'
                ? 'Nilai akhir = Lingkup Materi (semua TP) + ASTS'
                : 'Nilai akhir = Lingkup Materi (semua TP) + ASTS + ASAS'}
            </p>

            <div className="ml-auto flex items-center gap-2">
              {semester === '2' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDecisionOpen(true)}
                  className={cn(
                    'h-9 gap-1.5 rounded-xl border-emerald-200 bg-emerald-50 font-semibold text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800',
                    stats.decided > 0 && 'border-emerald-400 ring-1 ring-emerald-300'
                  )}
                >
                  <BadgeCheck className="h-4 w-4" />
                  Keputusan {isLevel6 ? 'Kelulusan' : 'Kenaikan'}
                  {stats.total > 0 && (
                    <span className="rounded-md bg-emerald-100 px-1.5 text-[10px]">
                      {stats.decided}/{stats.total}
                    </span>
                  )}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWeightsOpen(true)}
                className="h-9 gap-1.5 rounded-xl border-violet-200 bg-violet-50/60 font-semibold text-violet-700 hover:bg-violet-100 hover:text-violet-800"
              >
                <Scale className="h-4 w-4" />
                Bobot & Predikat
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
          <Badge className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-700">
            Semester {semesterLabel} · TA {academicYear}
          </Badge>
          <Badge className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
            {period === 'tengah' ? 'Rapor Tengah Semester' : 'Rapor Akhir Semester'}
          </Badge>
          {data && (
            <Badge className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
              Bobot LM {data.weights.lm}% · ASTS {data.weights.asts}% · ASAS {data.weights.asas}%
            </Badge>
          )}
          {data && (
            <Badge
              className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-700"
              title="Rentang predikat capaian kompetensi — diatur lewat Bobot & Predikat"
            >
              Predikat: SB ≥ {fmtBound(data.predicates.sangatBaik)} · B ≥ {fmtBound(data.predicates.baik)} · C ≥{' '}
              {fmtBound(data.predicates.cukup)}
            </Badge>
          )}
        </div>
      </div>

      {/* Daftar siswa */}
      {reportQ.isPending ? (
        <TableSkeleton rows={6} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Belum ada siswa di kelas ini"
          desc="Pilih kelas lain atau tambahkan siswa terlebih dahulu lewat menu Data Siswa."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Siswa</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kelas</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Rata-rata</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Mapel</th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Ketidakhadiran</th>
                  {semester === '2' && (
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Keputusan</th>
                  )}
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {students.map((s, i) => {
                  const filled = s.subjects.filter((x) => x.final !== null).length
                  return (
                    <motion.tr
                      key={s.id}
                      variants={rowVariants}
                      initial="hidden"
                      animate="show"
                      transition={{ delay: i * 0.02 }}
                      className="cursor-pointer transition-colors hover:bg-violet-50/40"
                      onClick={() => setSelected(s)}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
                              avatarColor(s.name)
                            )}
                          >
                            {getInitials(s.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">{s.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{s.nis}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant="secondary" className="rounded-lg bg-violet-50 font-medium text-violet-700">
                          {data?.classroom.name ?? '-'}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            'inline-flex min-w-[48px] justify-center rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums',
                            gradeBadgeClass(s.average)
                          )}
                        >
                          {s.average ?? '–'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-sm text-slate-700">
                        {totalSubjects > 0 ? `${filled}/${totalSubjects} mapel` : 'belum ada nilai'}
                      </td>
                      <td className="px-3 py-3">
                        <AttendanceChip attendance={s.attendance} />
                      </td>
                      {semester === '2' && (
                        <td className="px-3 py-3">
                          {s.decision.result ? (
                            <span
                              className={cn(
                                'inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold',
                                decisionBadgeClass(s.decision.result)
                              )}
                            >
                              {DECISION_LABEL[s.decision.result]}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">belum ditetapkan</span>
                          )}
                        </td>
                      )}
                      <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelected(s)}
                          className="h-8 gap-1.5 rounded-lg border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 hover:text-violet-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat Rapor
                        </Button>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {students.map((s, i) => {
              const filled = s.subjects.filter((x) => x.final !== null).length
              return (
                <motion.button
                  key={s.id}
                  variants={rowVariants}
                  initial="hidden"
                  animate="show"
                  transition={{ delay: i * 0.03 }}
                  onClick={() => setSelected(s)}
                  className="w-full rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-colors hover:bg-violet-50/40"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white',
                        avatarColor(s.name)
                      )}
                    >
                      {getInitials(s.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">{s.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {s.nis} · Kelas {data?.classroom.name ?? '-'}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'inline-flex min-w-[48px] shrink-0 justify-center rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums',
                        gradeBadgeClass(s.average)
                      )}
                    >
                      {s.average ?? '–'}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
                    <span className="text-xs text-slate-600">
                      {totalSubjects > 0 ? `${filled}/${totalSubjects} mapel` : 'belum ada nilai'}
                    </span>
                    <AttendanceChip attendance={s.attendance} />
                    {semester === '2' && s.decision.result && (
                      <span
                        className={cn(
                          'inline-flex rounded-lg px-2 py-0.5 text-[10px] font-bold',
                          decisionBadgeClass(s.decision.result)
                        )}
                      >
                        {DECISION_LABEL[s.decision.result]}
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-violet-700">
                      <Eye className="h-3.5 w-3.5" /> Lihat Rapor
                    </span>
                  </div>
                </motion.button>
              )
            })}
          </div>
        </>
      )}

      {/* Sheet rapor */}
      <Sheet open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto p-0 sm:max-w-2xl">
          <SheetHeader className="sr-only">
            <SheetTitle>Rapor siswa</SheetTitle>
          </SheetHeader>
          {selected && data && (
            <RaporSheetContent
              key={`${selected.id}-${data.period}`}
              student={selected}
              data={data}
              onPrint={handlePrint}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Overlay khusus cetak — hanya tampil sekejap sebelum dialog cetak terbuka.
          Mode kelas: semua rapor kelas terpilih, tiap rapor mulai di halaman baru. */}
      {printJob && data && (
        <div
          id="rapor-print"
          className={cn(
            'fixed inset-0 z-[100] overflow-auto bg-white',
            printJob.mode === 'all' && 'rapor-bulk'
          )}
        >
          <div className="no-print flex items-center justify-center gap-2 bg-violet-50 py-2.5 text-sm font-medium text-violet-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            {printJob.mode === 'all'
              ? `Menyiapkan ${students.length} rapor Kelas ${data.classroom.name} untuk dicetak…`
              : 'Menyiapkan dokumen untuk dicetak…'}
          </div>
          <div className="p-4 sm:p-8">
            <div className="mx-auto max-w-2xl">
              {printJob.mode === 'all' ? (
                students.map((s) => (
                  <div key={s.id} className="rapor-doc">
                    <RaporDocument student={s} data={data} />
                  </div>
                ))
              ) : (
                <RaporDocument student={printJob.student} data={data} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dialog bobot nilai */}
      <WeightsDialog open={weightsOpen} onOpenChange={setWeightsOpen} />

      {/* Dialog keputusan naik kelas / lulus */}
      {data && (
        <DecisionDialog
          open={decisionOpen}
          onOpenChange={setDecisionOpen}
          data={data}
          classId={Number(effectiveClassId)}
          classLevel={data.classroom.level}
        />
      )}
    </div>
  )
}

/* ---------------- isi sheet rapor + editor catatan wali ---------------- */

function RaporSheetContent({
  student,
  data,
  onPrint,
}: {
  student: RaporStudent
  data: ReportResponse
  onPrint: (s: RaporStudent) => void
}) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState(student.waliNote)

  const saveNote = useMutation({
    mutationFn: () =>
      apiPost('/report-cards/note', {
        studentId: student.id,
        semester: data.semester,
        academicYear: data.academicYear,
        waliNote: note,
      }),
    onSuccess: () => {
      toast.success('Catatan wali kelas dicatat')
      queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const mergedStudent = { ...student, waliNote: note }

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card/95 px-5 py-3 pr-14 backdrop-blur">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-800">{student.name}</p>
          <p className="text-xs text-muted-foreground">
            NIS {student.nis} · Kelas {data.classroom.name} · Semester {data.semester} (
            {data.semester === '1' ? 'Ganjil' : 'Genap'})
          </p>
        </div>
        <Button
          onClick={() => onPrint(mergedStudent)}
          className="h-9 shrink-0 gap-1.5 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700"
        >
          <Printer className="h-4 w-4" />
          <span className="hidden sm:inline">Cetak Rapor</span>
          <span className="sm:hidden">Cetak</span>
        </Button>
      </div>
      <div className="flex-1 space-y-4 bg-muted/40 p-4 sm:p-6">
        <RaporDocument student={mergedStudent} data={data} />

        {/* Editor catatan wali kelas — hanya di layar */}
        <div className="avoid-break rounded-2xl border border-violet-200 bg-card p-4 shadow-sm">
          <Label htmlFor="wali-note" className="text-sm font-semibold text-slate-800">
            Catatan Wali Kelas
          </Label>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Catatan ini tercetak pada bagian bawah rapor. Tuliskan pesan personal untuk anak & orang
            tuanya.
          </p>
          <Textarea
            id="wali-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Contoh: Jihan, kamu anak yang berani di kelas. Terus belajar ya!"
            className="mt-2.5 rounded-xl text-sm"
          />
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{note.length}/2000 karakter</span>
            <Button
              size="sm"
              onClick={() => saveNote.mutate()}
              disabled={saveNote.isPending || note === student.waliNote}
              className="h-8 gap-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700"
            >
              {saveNote.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Simpan Catatan
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------- rapor document (screen & print) ---------------- */

function RaporDocument({ student, data }: { student: RaporStudent; data: ReportResponse }) {
  const school = data.school
  const classroom = data.classroom
  const schoolName = school?.name ?? 'Sekolah'
  const city = (school?.city ?? '').replace(/^Kota\s+/, '')
  const level = classroom.level

  const wajib = student.subjects.filter((s) => s.category !== 'mulok')
  const mulok = student.subjects.filter((s) => s.category === 'mulok')
  const finals = student.subjects.map((s) => s.final).filter((v): v is number => v !== null)
  const avg = finals.length ? Math.round(finals.reduce((a, b) => a + b, 0) / finals.length) : null

  const periodLabel = data.period === 'tengah' ? 'TENGAH SEMESTER' : 'AKHIR SEMESTER'
  const semText = data.semester === '1' ? 'Ganjil' : 'Genap'
  const address = [school?.address, school?.district, school?.city, school?.province]
    .filter(Boolean)
    .join(', ')

  const decision = student.decision.result
  const decisionText = decision
    ? decision === 'naik'
      ? `Berdasarkan hasil belajar pada semester ${semText}, Ananda ${student.name} dinyatakan NAIK ke Kelas ${level + 1}.`
      : decision === 'tinggal'
        ? `Berdasarkan hasil belajar pada semester ${semText}, Ananda ${student.name} dinyatakan TINGGAL di Kelas ${level}.`
        : decision === 'lulus'
          ? `Berdasarkan hasil belajar yang dicapai selama mengikuti pendidikan, Ananda ${student.name} dinyatakan LULUS dari ${schoolName}.`
          : `Berdasarkan hasil belajar yang dicapai, Ananda ${student.name} dinyatakan TIDAK LULUS.`
    : null

  return (
    <article className="rapor-sheet rounded-2xl bg-white p-6 text-slate-800 shadow-sm sm:p-8 print:rounded-none print:shadow-none print:text-black">
      {/* Judul */}
      <div className="text-center">
        <h3 className="text-base font-bold uppercase tracking-[0.2em] text-slate-900">
          Laporan Hasil Belajar
        </h3>
        <p className="mt-0.5 text-sm font-bold uppercase tracking-[0.3em] text-slate-900">(Rapor)</p>
        <p className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-violet-700">
          {periodLabel} — Semester {semText}
        </p>
      </div>

      {/* Identitas siswa */}
      <div className="mt-4 grid grid-cols-1 gap-x-10 gap-y-1 text-[12px] sm:grid-cols-2">
        <IdentityRow label="Nama Murid" value={student.name} />
        <IdentityRow label="Kelas" value={`Kelas ${classroom.name}`} />
        <IdentityRow label="NIS / NISN" value={`${student.nis} / ${student.nisn || '-'}`} />
        <IdentityRow label="Fase" value={`Fase ${faseOfLevel(level)}`} />
        <IdentityRow label="Sekolah" value={schoolName} />
        <IdentityRow label="Semester" value={`${semText} (${data.semester})`} />
        {address && <IdentityRow label="Alamat" value={address} />}
        <IdentityRow label="Tahun Ajaran" value={data.academicYear} />
      </div>

      {/* Tabel nilai + uraian capaian */}
      <table className="mt-4 w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-slate-100 uppercase tracking-wide text-slate-600">
            <th className="w-8 border border-slate-300 px-1 py-1.5 text-center font-semibold">No</th>
            <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">Mata Pelajaran</th>
            <th className="w-14 border border-slate-300 px-1 py-1.5 text-center font-semibold">Nilai Akhir</th>
            <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">
              Capaian Kompetensi
            </th>
          </tr>
        </thead>
        <tbody>
          {wajib.length > 0 && (
            <tr className="bg-slate-50">
              <td colSpan={4} className="border border-slate-300 px-2 py-1 font-semibold text-slate-700">
                A. Mata Pelajaran Wajib
              </td>
            </tr>
          )}
          {wajib.map((s, i) => (
            <SubjectRow key={s.subject} no={i + 1} s={s} />
          ))}
          {mulok.length > 0 && (
            <tr className="bg-slate-50">
              <td colSpan={4} className="border border-slate-300 px-2 py-1 font-semibold text-slate-700">
                B. Muatan Lokal
              </td>
            </tr>
          )}
          {mulok.map((s, i) => (
            <SubjectRow key={s.subject} no={i + 1} s={s} />
          ))}
          {student.subjects.length === 0 && (
            <tr>
              <td colSpan={4} className="border border-slate-300 px-3 py-4 text-center text-[11px] text-slate-400">
                Belum ada nilai yang diinput untuk semester ini
              </td>
            </tr>
          )}
          <tr className="font-bold">
            <td colSpan={2} className="border border-slate-300 px-2 py-1.5">
              Rata-rata
            </td>
            <td className="border border-slate-300 px-1 py-1.5 text-center tabular-nums">{avg ?? '–'}</td>
            <td className="border border-slate-300" />
          </tr>
        </tbody>
      </table>

      {/* Ketidakhadiran */}
      <div className="avoid-break mt-4 rounded-lg border border-slate-300 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Ketidakhadiran
        </p>
        <div className="mt-1.5 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[11px] text-slate-500">Sakit</p>
            <p className="text-sm font-bold text-amber-700">{student.attendance.sakit} Hari</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Izin</p>
            <p className="text-sm font-bold text-sky-700">{student.attendance.izin} Hari</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Tanpa Keterangan</p>
            <p className="text-sm font-bold text-rose-700">{student.attendance.alpha} Hari</p>
          </div>
        </div>
      </div>

      {/* Keputusan naik kelas / lulus */}
      {decisionText && (
        <div className="avoid-break mt-3 rounded-lg border border-emerald-300 bg-emerald-50/70 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            Keputusan {level >= 6 ? 'Kelulusan' : 'Kenaikan Kelas'}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-slate-800">
            {decisionText}
            {student.decision.decisionDate && (
              <span className="ml-1 text-slate-500">
                ({formatDateIDLong(student.decision.decisionDate)})
              </span>
            )}
          </p>
        </div>
      )}

      {/* Catatan wali kelas */}
      <div className="avoid-break mt-3 rounded-lg border border-slate-300 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Catatan Wali Kelas
        </p>
        <p className="mt-1.5 min-h-[3.5rem] whitespace-pre-wrap text-[12px] leading-relaxed text-slate-800">
          {student.waliNote || <span className="italic text-slate-400">Belum ada catatan.</span>}
        </p>
      </div>

      {/* Tanggapan orang tua */}
      <div className="avoid-break mt-3 rounded-lg border border-slate-300 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Tanggapan Orang Tua / Wali
        </p>
        <div className="mt-2 space-y-3">
          <div className="border-b border-dotted border-slate-400" />
          <div className="border-b border-dotted border-slate-400" />
        </div>
      </div>

      {/* Sentuhan manusiawi — hanya di layar */}
      <div className="no-print mt-4 text-center">
        <HandwrittenText className="text-base text-violet-500">
          terus semangat belajarnya ya!
        </HandwrittenText>
      </div>

      {/* Tanda tangan */}
      <div className="avoid-break mt-6 text-[12px] text-slate-800">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p>&nbsp;</p>
            <p>Orang Tua / Wali</p>
            <div className="h-16" />
            <p className="font-semibold underline underline-offset-4">
              {student.name.split(' ')[0]}
            </p>
          </div>
          <div>
            <p>&nbsp;</p>
            <p>Wali Kelas</p>
            <div className="h-16" />
            <p className="font-semibold underline underline-offset-4">
              {classroom.homeroomTeacher}
            </p>
            <p className="text-[10px] text-slate-500">
              NIP {classroom.homeroomNip || '-'}
            </p>
          </div>
          <div>
            <p>
              {city}, {formatDateIDLong(new Date())}
            </p>
            <p>Kepala Sekolah</p>
            <div className="h-16" />
            <p className="font-semibold underline underline-offset-4">
              {school?.principal ?? '-'}
            </p>
            <p className="text-[10px] text-slate-500">
              NIP {school?.principalNip || '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Footer identitas — tampil saat dicetak (tiap halaman) */}
      <div className="rapor-print-footer hidden text-center text-[8px] text-slate-500">
        Kelas {classroom.name} | {student.name.toUpperCase()} | NIS {student.nis}
      </div>
    </article>
  )
}

function SubjectRow({ no, s }: { no: number; s: RaporSubject }) {
  return (
    <tr>
      <td className="border border-slate-300 px-1 py-1.5 text-center tabular-nums">{no}</td>
      <td className="border border-slate-300 px-2 py-1.5">
        <p className="font-semibold leading-snug">{s.subject}</p>
        <p className="mt-0.5 text-[9px] text-slate-500">
          LM {s.rataTp ?? '–'} ({s.tpFilled}/{s.tpCount} TP)
          {s.sts !== null ? ` · ASTS ${s.sts}` : ''}
          {s.sas !== null ? ` · ASAS ${s.sas}` : ''}
        </p>
      </td>
      <td className="border border-slate-300 px-1 py-1.5 text-center font-bold tabular-nums">
        {s.final ?? '–'}
      </td>
      <td className="border border-slate-300 px-2 py-1.5 text-justify align-top leading-relaxed text-slate-700">
        {s.tpFilled > 0 ? s.uraian : <span className="italic text-slate-400">Belum ada data capaian.</span>}
      </td>
    </tr>
  )
}

/* ---------------- dialog bobot nilai & rentang predikat ---------------- */

function WeightsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient()
  const cfgQ = useQuery({
    queryKey: ['rapor-config'],
    queryFn: () => apiGet<RaporConfigResponse>('/report-cards/config'),
  })
  const src = cfgQ.data ?? {
    lm: DEFAULT_WEIGHTS.lm,
    asts: DEFAULT_WEIGHTS.asts,
    asas: DEFAULT_WEIGHTS.asas,
    predicates: DEFAULT_PREDICATES,
  }

  // draf: null = belum diedit → turun langsung dari data server
  const [draft, setDraft] = useState<{
    lm: string
    asts: string
    asas: string
    sangatBaik: string
    baik: string
    cukup: string
  } | null>(null)
  const lm = draft?.lm ?? String(src.lm)
  const asts = draft?.asts ?? String(src.asts)
  const asas = draft?.asas ?? String(src.asas)
  const sangatBaik = draft?.sangatBaik ?? String(src.predicates.sangatBaik)
  const baik = draft?.baik ?? String(src.predicates.baik)
  const cukup = draft?.cukup ?? String(src.predicates.cukup)

  function updateDraft(key: 'lm' | 'asts' | 'asas' | 'sangatBaik' | 'baik' | 'cukup', value: string) {
    setDraft({ lm, asts, asas, sangatBaik, baik, cukup, [key]: value })
  }

  function close(v: boolean) {
    onOpenChange(v)
    if (!v) setDraft(null)
  }

  const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))
  const lmV = num(lm)
  const astsV = num(asts)
  const asasV = num(asas)
  const total = lmV + astsV + asasV
  const weightsValid =
    [lmV, astsV, asasV].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) && total > 0

  const sbV = num(sangatBaik)
  const bV = num(baik)
  const cV = num(cukup)
  const predicatesValid = validPredicates({ sangatBaik: sbV, baik: bV, cukup: cV })

  const save = useMutation({
    mutationFn: () =>
      apiPatch<RaporConfigResponse>('/report-cards/config', {
        lm: lmV,
        asts: astsV,
        asas: asasV,
        predicates: { sangatBaik: sbV, baik: bV, cukup: cV },
      }),
    onSuccess: () => {
      toast.success('Pengaturan rapor tersimpan', {
        description: `Bobot LM ${lmV} · ASTS ${astsV} · ASAS ${asasV} — Predikat SB ≥ ${fmtBound(
          sbV
        )} · B ≥ ${fmtBound(bV)} · C ≥ ${fmtBound(cV)}`,
      })
      queryClient.invalidateQueries({ queryKey: ['rapor-config'] })
      queryClient.invalidateQueries({ queryKey: ['report-cards'] })
      queryClient.invalidateQueries({ queryKey: ['grades'] })
      close(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const pct = (v: number) => (total > 0 ? `${Math.round((v / total) * 100)}%` : '–')

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base">Bobot Nilai & Rentang Predikat</DialogTitle>
          <DialogDescription>
            Bobot menghitung nilai akhir rapor; rentang predikat menentukan deskripsi capaian
            kompetensi tiap TP sesuai perolehan nilai siswa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* --- bobot --- */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Bobot Nilai Akhir
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="w-lm" className="text-xs font-semibold">
                  LM (%)
                </Label>
                <Input
                  id="w-lm"
                  type="number"
                  min={0}
                  max={100}
                  value={lm}
                  onChange={(e) => updateDraft('lm', e.target.value)}
                  className="h-10 rounded-xl"
                />
                <p className="text-[10px] text-muted-foreground">Rata-rata semua TP</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-asts" className="text-xs font-semibold">
                  ASTS (%)
                </Label>
                <Input
                  id="w-asts"
                  type="number"
                  min={0}
                  max={100}
                  value={asts}
                  onChange={(e) => updateDraft('asts', e.target.value)}
                  className="h-10 rounded-xl"
                />
                <p className="text-[10px] text-muted-foreground">Sumatif tengah semester</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-asas" className="text-xs font-semibold">
                  ASAS (%)
                </Label>
                <Input
                  id="w-asas"
                  type="number"
                  min={0}
                  max={100}
                  value={asas}
                  onChange={(e) => updateDraft('asas', e.target.value)}
                  className="h-10 rounded-xl"
                />
                <p className="text-[10px] text-muted-foreground">Sumatif akhir semester</p>
              </div>
            </div>

            <div className="rounded-xl bg-violet-50/70 p-3 text-[11px] leading-relaxed text-violet-800">
              <p className="font-semibold">
                Total bobot: {Number.isFinite(total) ? total : '–'}%{' '}
                {total === 100 ? '(seimbang)' : '(akan dinormalisasi otomatis)'}
              </p>
              <p className="mt-1">
                Porsi efektif — akhir semester: LM {pct(lmV)} · ASTS {pct(astsV)} · ASAS {pct(asasV)}
              </p>
              {lmV + astsV > 0 && (
                <p>
                  Porsi efektif — tengah semester: LM{' '}
                  {Math.round((lmV / (lmV + astsV)) * 100)}% · ASTS {Math.round((astsV / (lmV + astsV)) * 100)}%
                </p>
              )}
            </div>
          </div>

          {/* --- rentang predikat --- */}
          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-3.5">
            <div>
              <p className="text-xs font-semibold text-slate-700">Rentang Predikat Capaian Kompetensi</p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Batas bawah nilai TP untuk tiap predikat pada deskripsi capaian — nilai di bawah
                &ldquo;Cukup&rdquo; dituliskan &ldquo;masih perlu bimbingan&rdquo;.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="p-sb" className="text-xs font-semibold">
                  Sangat Baik ≥
                </Label>
                <Input
                  id="p-sb"
                  type="number"
                  min={0}
                  max={100}
                  value={sangatBaik}
                  onChange={(e) => updateDraft('sangatBaik', e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-b" className="text-xs font-semibold">
                  Baik ≥
                </Label>
                <Input
                  id="p-b"
                  type="number"
                  min={0}
                  max={100}
                  value={baik}
                  onChange={(e) => updateDraft('baik', e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-c" className="text-xs font-semibold">
                  Cukup ≥
                </Label>
                <Input
                  id="p-c"
                  type="number"
                  min={0}
                  max={100}
                  value={cukup}
                  onChange={(e) => updateDraft('cukup', e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            {/* pratinjau rentang */}
            <div className="flex h-7 w-full overflow-hidden rounded-lg border border-border text-[10px] font-semibold">
              <div
                className="flex items-center justify-center bg-emerald-100 text-emerald-800"
                style={{ width: `${100 - (Number.isFinite(sbV) ? Math.min(100, Math.max(0, sbV)) : 90)}%` }}
                title="Sangat Baik"
              >
                {Number.isFinite(sbV) && 100 - sbV >= 18 ? `≥ ${fmtBound(sbV)} SB` : ''}
              </div>
              <div
                className="flex items-center justify-center bg-green-100 text-green-800"
                style={{ width: `${(Number.isFinite(sbV) ? sbV : 90) - (Number.isFinite(bV) ? bV : 80)}%` }}
                title="Baik"
              >
                {Number.isFinite(bV) && sbV - bV >= 14 ? `${fmtBound(bV)}–${fmtBound(sbV)}` : ''}
              </div>
              <div
                className="flex items-center justify-center bg-amber-100 text-amber-800"
                style={{ width: `${(Number.isFinite(bV) ? bV : 80) - (Number.isFinite(cV) ? cV : 75)}%` }}
                title="Cukup"
              >
                {Number.isFinite(cV) && bV - cV >= 12 ? `${fmtBound(cV)}–${fmtBound(bV)}` : ''}
              </div>
              <div
                className="flex items-center justify-center bg-rose-100 text-rose-800"
                style={{ width: `${Number.isFinite(cV) ? Math.min(100, Math.max(0, cV)) : 75}%` }}
                title="Masih perlu bimbingan"
              >
                {Number.isFinite(cV) && cV >= 20 ? `< ${fmtBound(cV)} MPB` : ''}
              </div>
            </div>
            {!predicatesValid && (
              <p className="text-[11px] font-medium text-rose-600">
                Rentang tidak valid — pastikan Cukup &lt; Baik &lt; Sangat Baik ≤ 100 (minimal 0).
              </p>
            )}
          </div>
        </div>

        <Button
          className="h-10 w-full rounded-xl bg-violet-600 text-white hover:bg-violet-700"
          onClick={() => save.mutate()}
          disabled={!weightsValid || !predicatesValid || save.isPending}
        >
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />}
          Simpan Pengaturan
        </Button>
      </DialogContent>
    </Dialog>
  )
}

/* ---------------- dialog keputusan naik kelas / lulus ---------------- */

function DecisionDialog({
  open,
  onOpenChange,
  data,
  classId,
  classLevel,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  data: ReportResponse
  classId: number
  classLevel: number
}) {
  const queryClient = useQueryClient()
  const isGrade6 = classLevel >= 6
  const today = new Date().toISOString().slice(0, 10)

  // draf keputusan: null = belum disentuh → turun langsung dari data server
  const [draftChoices, setDraftChoices] = useState<Record<number, string> | null>(null)
  const [draftDate, setDraftDate] = useState<string | null>(null)
  const choices: Record<number, string> =
    draftChoices ??
    Object.fromEntries(
      data.students.map((s) => [s.id, s.decision.result ?? (isGrade6 ? 'lulus' : 'naik')])
    )
  const date = draftDate ?? today

  function close(v: boolean) {
    onOpenChange(v)
    if (!v) {
      setDraftChoices(null)
      setDraftDate(null)
    }
  }

  const options = isGrade6
    ? [
        { value: 'lulus', label: 'Lulus' },
        { value: 'tidak-lulus', label: 'Tidak Lulus' },
      ]
    : [
        { value: 'naik', label: 'Naik Kelas' },
        { value: 'tinggal', label: 'Tinggal Kelas' },
      ]

  const save = useMutation({
    mutationFn: () =>
      apiPost<{ updated: number }>('/report-cards/decision', {
        classId,
        academicYear: data.academicYear,
        date,
        students: data.students.map((s) => ({ studentId: s.id, result: choices[s.id] })),
      }),
    onSuccess: (res: { updated: number }) => {
      toast.success('Keputusan tersimpan', {
        description: `${res.updated} siswa — tercatat di Buku Induk & rapor.`,
      })
      queryClient.invalidateQueries({ queryKey: ['report-cards'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      close(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const undecided = Object.values(choices).filter((v) => !v).length

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base">
            {isGrade6 ? 'Keputusan Kelulusan — Kelas 6' : 'Keputusan Kenaikan Kelas'}
          </DialogTitle>
          <DialogDescription>
            {isGrade6
              ? 'Tetapkan status kelulusan siswa kelas 6 — tercetak pada rapor akhir semester genap.'
              : 'Tetapkan status naik / tinggal kelas — tercetak pada rapor akhir semester genap.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="decision-date" className="text-xs font-semibold">
                Tanggal Keputusan
              </Label>
              <Input
                id="decision-date"
                type="date"
                value={date}
                onChange={(e) => setDraftDate(e.target.value)}
                className="h-10 w-[170px] rounded-xl"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                onClick={() =>
                  setDraftChoices(Object.fromEntries(data.students.map((s) => [s.id, options[0].value])))
                }
              >
                Semua {options[0].label}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-amber-200 bg-amber-50 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                onClick={() =>
                  setDraftChoices(Object.fromEntries(data.students.map((s) => [s.id, options[1].value])))
                }
              >
                Semua {options[1].label}
              </Button>
            </div>
          </div>

          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {data.students.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-card p-2.5"
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white',
                    avatarColor(s.name)
                  )}
                >
                  {getInitials(s.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{s.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    NIS {s.nis} · rata-rata {s.average ?? '–'}
                  </p>
                </div>
                <Select
                  value={choices[s.id] ?? ''}
                  onValueChange={(v: string) => setDraftChoices((c) => ({ ...(c ?? choices), [s.id]: v }))}
                >
                  <SelectTrigger
                    className={cn(
                      'h-9 w-[150px] rounded-lg text-xs font-semibold',
                      choices[s.id] === options[0].value && 'border-emerald-300 text-emerald-700',
                      choices[s.id] === options[1].value && 'border-amber-300 text-amber-700'
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </div>

        <Button
          className="h-10 w-full rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
          onClick={() => save.mutate()}
          disabled={save.isPending || undecided > 0}
        >
          {save.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <BadgeCheck className="h-4 w-4" />
          )}
          Simpan Keputusan {data.students.length} Siswa
        </Button>
      </DialogContent>
    </Dialog>
  )
}

/* ---------------- small local components ---------------- */

function IdentityRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <span className="w-24 shrink-0 text-slate-500">{label}</span>
      <span className="min-w-0 font-medium text-slate-800">: {value}</span>
    </div>
  )
}

function AttendanceChip({
  attendance,
}: {
  attendance: { sakit: number; izin: number; alpha: number }
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium">
      <span className="text-amber-600">S:{attendance.sakit}</span>
      <span className="text-sky-600">I:{attendance.izin}</span>
      <span className="text-rose-600">A:{attendance.alpha}</span>
    </span>
  )
}
