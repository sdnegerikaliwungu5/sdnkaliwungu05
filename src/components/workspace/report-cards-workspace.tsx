'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  Download,
  Loader2,
  Printer,
  Save,
  Scale,
  TrendingUp,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPatch, apiPost, qs } from '@/lib/api'
import { avatarColor, getInitials } from '@/lib/format'
import { averageOf, rankByAverage } from '@/lib/peringkat'
import {
  DEFAULT_WEIGHTS,
  DEFAULT_PREDICATES,
  validPredicates,
  type PredicateThresholds,
  type RaporPeriod,
  type RaporWeights,
} from '@/lib/grade-math'
import { PageHeader } from '@/components/shared/page-header'
import { downloadLeger } from '@/lib/leger-excel'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RaporDocument, RAPOR_CSS, RAPOR_PRINT_CSS } from '@/components/report-cards/rapor-document'
import { KokurikulerTab } from '@/components/report-cards/kokurikuler-tab'
import { EkskulTab } from '@/components/report-cards/ekskul-tab'
import { RecapTable } from '@/components/report-cards/intrakurikuler-tab'
import { PrintDialog } from '@/components/report-cards/print-dialog'
import { PiagamDialog } from '@/components/report-cards/piagam-dialog'
import type { ClassItem, PrintItem, RaporStudent, ReportResponse } from '@/components/report-cards/types'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

/** bentuk respons /api/report-cards/config */
interface RaporConfigResponse extends RaporWeights {
  predicates: PredicateThresholds
}

/** format batas predikat tanpa desimal nol (90 → "90", 87.5 → "87,5") */
function fmtBound(v: number): string {
  return String(Math.round(v * 10) / 10).replace('.', ',')
}

interface SchoolSettings {
  semester: string
  academicYear: string
}

const DECISION_LABEL: Record<string, string> = {
  naik: 'Naik Kelas',
  tinggal: 'Tinggal Kelas',
  lulus: 'Lulus',
  'tidak-lulus': 'Tidak Lulus',
}

/* ---------------- workspace ---------------- */

export function ReportCardsWorkspace() {
  const [classId, setClassId] = useState('')
  const [period, setPeriod] = useState<RaporPeriod>('akhir')
  const [tab, setTab] = useState('intrakurikuler')
  const [selected, setSelected] = useState<RaporStudent | null>(null)
  const [printItems, setPrintItems] = useState<PrintItem[] | null>(null)
  const [printOpen, setPrintOpen] = useState(false)
  const [piagamOpen, setPiagamOpen] = useState(false)
  const [weightsOpen, setWeightsOpen] = useState(false)
  const [decisionOpen, setDecisionOpen] = useState(false)
  const queryClient = useQueryClient()
  const saveDate = useMutation({
    mutationFn: (raporDate: string) => apiPatch('/report-cards/config', { raporDate }),
    onSuccess: () => {
      toast.success('Tanggal rapor disimpan')
      void queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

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

  const averages = useMemo(
    () => new Map(students.map((s) => [s.id, averageOf(s.subjects.map((x) => x.final))])),
    [students]
  )
  const ranks = useMemo(
    () => rankByAverage(students.map((s) => ({ id: s.id, average: averages.get(s.id) ?? null }))),
    [students, averages]
  )
  const ranked = students
    .filter((s) => ranks.has(s.id))
    .map((s) => ({ id: s.id, name: s.name, rank: ranks.get(s.id)!, average: averages.get(s.id)! }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))

  async function handleLeger() {
    if (!data) return
    const entries = data.students.flatMap((s) => s.ekskul)
    try {
      await downloadLeger(
        {
          schoolName: data.school?.name ?? 'Sekolah',
          className: data.classroom.name,
          principal: data.school?.principal ?? '',
          principalNip: data.school?.principalNip ?? '',
          teacher: data.classroom.homeroomTeacher !== '-' ? data.classroom.homeroomTeacher : '',
          teacherNip: data.classroom.homeroomNip ?? '',
          subjects: [...new Set(data.students.flatMap((s) => s.subjects.map((x) => x.subject)))],
          kokurikuler: data.kegiatan,
          ekskul: [...new Map(entries.map((e) => [e.ekskulId, { id: e.ekskulId, name: e.name }])).values()].sort((a, b) => a.id - b.id),
          students: data.students.map((s) => ({
            name: s.name,
            finals: Object.fromEntries(s.subjects.map((x) => [x.subject, x.final])),
            capaian: s.capaian,
            ekskul: s.ekskul,
          })),
        },
        `leger-${data.classroom.name}-semester-${data.semester}-${data.academicYear.replace('/', '-')}${data.period === 'tengah' ? '-tengah' : ''}.xlsx`
      )
    } catch {
      toast.error('Leger gagal dibuat, coba lagi')
    }
  }

  /* ---- cetak rapor: overlay khusus agar hasilnya bersih ---- */
  useEffect(() => {
    if (!printItems) return
    const t = setTimeout(() => {
      try {
        window.print()
      } catch {
        // beberapa lingkungan headless tidak mendukung print — abaikan
      }
      setPrintItems(null)
    }, printItems.length > 1 ? 600 : 250)
    return () => clearTimeout(t)
  }, [printItems])

  const semesterLabel = `${semester} (${semester === '1' ? 'Ganjil' : 'Genap'})`
  const isLevel6 = activeClass?.level === 6
  const periodProps = { classId: effectiveClassId, className: activeClass?.name ?? '', semester, year: academicYear }

  return (
    <div>
      <PageHeader moduleKey="report-cards" subtitle="Cetak rapor tengah & akhir semester">
        <Button variant="outline" size="sm" onClick={handleLeger} disabled={!data?.students.length} className="h-9 gap-1.5 rounded-xl">
          <Download className="h-4 w-4" />
          Leger
        </Button>
        <Button
          size="sm"
          onClick={() => setPrintOpen(true)}
          disabled={!data}
          className="h-9 gap-1.5 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700"
        >
          <Printer className="h-4 w-4" />
          Cetak
        </Button>
      </PageHeader>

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

            <label className="ml-auto flex items-center gap-2 text-xs font-medium text-slate-600">
              Tanggal rapor
              <Input type="date" className="h-9 w-[160px] rounded-xl" key={data?.raporDate ?? ''} defaultValue={data?.raporDate ?? ''}
                title="Kosongkan untuk memakai tanggal saat dicetak"
                onBlur={(e) => { if (data && e.target.value !== (data.raporDate ?? '')) saveDate.mutate(e.target.value) }} />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
          <Badge className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-700">
            Semester {semesterLabel} · TA {academicYear}
          </Badge>
          <Badge className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
            {period === 'tengah' ? 'Rapor Tengah Semester' : 'Rapor Akhir Semester'}
          </Badge>
        </div>
      </div>

      <style>{RAPOR_CSS}</style>

      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList className="h-11 w-full rounded-xl sm:w-fit">
          <TabsTrigger value="intrakurikuler" className="rounded-lg px-4">Intrakurikuler</TabsTrigger>
          <TabsTrigger value="kokurikuler" className="rounded-lg px-4">Kokurikuler</TabsTrigger>
          <TabsTrigger value="ekstrakurikuler" className="rounded-lg px-4">Ekstrakurikuler</TabsTrigger>
        </TabsList>

        <TabsContent value="intrakurikuler" className="space-y-4">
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

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card p-3 shadow-sm">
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
            <p className="w-full text-[11px] leading-snug text-muted-foreground">
              {period === 'tengah'
                ? 'Nilai akhir = Lingkup Materi (semua TP) + ASTS'
                : 'Nilai akhir = Lingkup Materi (semua TP) + ASTS + ASAS'}
            </p>
          </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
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
              <Button size="sm" onClick={() => setPiagamOpen(true)} disabled={!ranked.length} className="h-9 gap-1.5 rounded-xl bg-amber-500 font-semibold text-white hover:bg-amber-600">
                <Award className="h-4 w-4" />
                Cetak Piagam
              </Button>
            </div>

          {reportQ.isPending ? (
            <TableSkeleton rows={6} />
          ) : students.length === 0 ? (
            <EmptyState
              icon={Award}
              title="Belum ada siswa di kelas ini"
              desc="Pilih kelas lain atau tambahkan siswa terlebih dahulu lewat menu Data Siswa."
            />
          ) : (
            <RecapTable
              students={students}
              ranks={ranks}
              averages={averages}
              decisionLabel={semester === '2' ? (r) => (r ? DECISION_LABEL[r] : 'belum ditetapkan') : null}
              onOpen={setSelected}
            />
          )}
        </TabsContent>

        {/* tetap terpasang agar isian yang belum disimpan tidak hilang saat pindah tab */}
        <TabsContent value="kokurikuler" forceMount className="data-[state=inactive]:hidden">
          <KokurikulerTab key={`${effectiveClassId}-${academicYear}-${semester}`} {...periodProps} />
        </TabsContent>
        <TabsContent value="ekstrakurikuler" forceMount className="data-[state=inactive]:hidden">
          <EkskulTab key={`${effectiveClassId}-${academicYear}-${semester}`} {...periodProps} />
        </TabsContent>
      </Tabs>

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
              onPrint={setPrintItems}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Overlay khusus cetak — hanya tampil sekejap sebelum dialog cetak terbuka */}
      {printItems && createPortal(
        <div id="rapor-print" className="fixed inset-0 z-[100] overflow-auto bg-white">
          <style>{RAPOR_PRINT_CSS}</style>
          <div className="no-print flex items-center justify-center gap-2 bg-violet-50 py-2.5 text-sm font-medium text-violet-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            Menyiapkan {printItems.length} rapor untuk dicetak…
          </div>
          <div className="rp-wrap mx-auto max-w-3xl p-4 sm:p-8">
            {printItems.map((it) => (
              <RaporDocument key={it.key} student={it.student} data={it.data} />
            ))}
          </div>
        </div>,
        document.body
      )}

      <PrintDialog open={printOpen} onOpenChange={setPrintOpen} data={data} classes={classesQ.data ?? []} onPrint={setPrintItems} />
      {piagamOpen && data && (
        <PiagamDialog open onOpenChange={setPiagamOpen} data={data} students={ranked} />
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
  onPrint: (items: PrintItem[]) => void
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
          onClick={() => onPrint([{ key: String(student.id), student: mergedStudent, data }])}
          className="h-9 shrink-0 gap-1.5 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700"
        >
          <Printer className="h-4 w-4" />
          <span className="hidden sm:inline">Cetak Rapor</span>
          <span className="sm:hidden">Cetak</span>
        </Button>
      </div>
      <div className="flex-1 space-y-4 bg-muted/40 p-4 sm:p-6">
        <div className="rp-screen">
          <RaporDocument student={mergedStudent} data={data} />
        </div>

        <details className="rounded-2xl border border-border bg-card p-4 text-xs">
          <summary className="cursor-pointer text-sm font-semibold">Rincian nilai (rata-rata {student.average ?? '–'})</summary>
          <ul className="mt-2 space-y-1">
            {student.subjects.map((x) => (
              <li key={x.subject}>
                <b>{x.subject}</b>: LM {x.rataTp ?? '–'} ({x.tpFilled}/{x.tpCount} TP) · ASTS {x.sts ?? '–'} · ASAS {x.sas ?? '–'} · Akhir {x.final ?? '–'}
              </li>
            ))}
          </ul>
        </details>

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

