'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  ListPlus,
  Loader2,
  Plus,
  Table2,
  Users,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiPost } from '@/lib/api'
import { EmptyState } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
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

/* ---------------- types (cermin grades-workspace / API) ---------------- */

interface TpItem {
  id: number
  title: string
  order: number
}

interface GradeRow {
  studentId: number
  nis: string
  name: string
  tpScores: Record<string, number | null>
  sts: number | null
  sas: number | null
  recorded: boolean
}

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

interface SubjectItem {
  id: number
  name: string
  order: number
  tpCount: number
}

interface GradesResponse {
  subject: { id: number; name: string }
  semester: string
  academicYear: string
  tps: TpItem[]
  rows: GradeRow[]
}

/** kolom yang sedang menjadi fokus input (satu TP, ASTS, atau ASAS) */
type Column = { kind: 'tp'; tp: TpItem } | { kind: 'sts' } | { kind: 'sas' }

/** label singkat — ASTS (Asesmen Sumatif Tengah Semester) & ASAS (Asesmen Sumatif Akhir Semester) */
const SUMATIF_LABEL = { sts: 'ASTS', sas: 'ASAS' } as const

type SaveStatus = 'idle' | 'saving' | 'error'

/** delay autosave setelah nilai terakhir diubah */
const AUTOSAVE_DELAY = 800

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

/* ---------------- helpers (perilaku sama dengan mode tabel) ---------------- */

/** parse "87,5" / "87.5" → 87.5 ; "" → null */
function parseDraftValue(v: string): number | null {
  const t = v.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  if (!Number.isFinite(n)) return null
  return Math.min(100, Math.max(0, n))
}

/** hanya angka + maksimal satu pemisah desimal (koma/titik), maks 5 karakter, clamp 0–100 */
function sanitizeScoreInput(v: string): string {
  let s = v.replace(/[^\d.,]/g, '')
  const sepCount = (s.match(/[.,]/g) ?? []).length
  if (sepCount > 1) {
    const first = s.search(/[.,]/)
    s = s.slice(0, first + 1) + s.slice(first + 1).replace(/[.,]/g, '')
  }
  s = s.slice(0, 5)
  if (s.length >= 3 && /^\d{3,}$/.test(s)) s = String(Math.min(Number(s), 100))
  return s
}

function serverValueOf(col: Column, row: GradeRow): number | null {
  if (col.kind === 'tp') return row.tpScores[String(col.tp.id)] ?? null
  if (col.kind === 'sts') return row.sts
  return row.sas
}

function serverString(col: Column, row: GradeRow): string {
  const v = serverValueOf(col, row)
  return v === null ? '' : String(v)
}

function columnLabel(col: Column): string {
  if (col.kind === 'tp') return `TP ${col.tp.order + 1}`
  return SUMATIF_LABEL[col.kind]
}

function columnKey(col: Column): string {
  return col.kind === 'tp' ? `tp:${col.tp.id}` : col.kind
}

function columnLongTitle(col: Column): string {
  if (col.kind === 'tp') return col.tp.title
  if (col.kind === 'sts') return 'Asesmen Sumatif Tengah Semester'
  return 'Asesmen Sumatif Akhir Semester'
}

/* ---------------- komponen utama ---------------- */

/**
 * Mode "Input Cepat" modul Nilai — fokus satu kolom (TP / ASTS / ASAS) dalam satu waktu,
 * satu input besar per siswa, autosave tersinkron per siswa.
 */
export function QuickInputView({
  classes,
  subjects,
  rows,
  tps,
  classId,
  subjectId,
  semester,
  academicYear,
  queryKey,
  onClassChange,
  onSubjectChange,
  onExit,
  onAddTp,
  onManageSubjects,
  flushRef,
}: {
  classes: ClassItem[]
  subjects: SubjectItem[]
  rows: GradeRow[]
  tps: TpItem[]
  classId: string
  subjectId: string
  semester: string
  academicYear: string
  queryKey: readonly unknown[]
  onClassChange: (id: string) => void
  onSubjectChange: (id: string) => void
  onExit: () => void
  onAddTp: () => void
  onManageSubjects: () => void
  /** diisi agar induk (grades-workspace) bisa mem-flush sebelum berpindah mode */
  flushRef?: { current: (() => Promise<boolean>) | null }
}) {
  const queryClient = useQueryClient()

  const [column, setColumn] = useState<Column | null>(() =>
    tps.length ? { kind: 'tp', tp: tps[0] } : null
  )
  /** draf teks mentah per siswa — HANYA untuk kolom aktif; entri = sel yang diedit user */
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [statuses, setStatuses] = useState<Record<number, SaveStatus>>({})
  const [flushing, setFlushing] = useState(false)

  const draftsRef = useRef<Record<number, string>>({})
  const timersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const inflightRef = useRef(new Map<number, Promise<boolean>>())
  const errorToastRef = useRef(false)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  /** nilai terbaru untuk logika async — selalu diperbarui setelah commit render */
  const latestRef = useRef({ column, rows, subjectId, semester, academicYear, queryKey })
  useEffect(() => {
    latestRef.current = { column, rows, subjectId, semester, academicYear, queryKey }
  })

  /* pilih otomatis TP pertama saat tersedia, atau ganti bila TP aktif terhapus */
  useEffect(() => {
    setColumn((prev) => {
      if (!tps.length) return null
      if (!prev) return { kind: 'tp', tp: tps[0] }
      if (prev.kind === 'tp' && !tps.some((t) => t.id === prev.tp.id)) return { kind: 'tp', tp: tps[0] }
      return prev
    })
  }, [tps])

  /* draf hanya berlaku untuk kolom aktif — bersihkan saat kolom berganti */
  useEffect(() => {
    draftsRef.current = {}
    setDrafts({})
    setStatuses({})
    for (const t of timersRef.current.values()) clearTimeout(t)
    timersRef.current.clear()
  }, [column])

  /* ---------------- status kecil ---------------- */

  function setStatus(studentId: number, s: SaveStatus) {
    setStatuses((prev) => (prev[studentId] === s ? prev : { ...prev, [studentId]: s }))
  }

  const notifySaveError = useCallback(() => {
    if (errorToastRef.current) return
    errorToastRef.current = true
    toast.error('Gagal menyimpan nilai otomatis', {
      description: 'Periksa koneksi internet, lalu ubah/ketik ulang nilai yang bertanda kuning.',
    })
    window.setTimeout(() => {
      errorToastRef.current = false
    }, 8000)
  }, [])

  /* ---------------- autosave per siswa ---------------- */

  /** perbarui cache daftar nilai secara diam-diam (tanpa refetch) agar hitungan chip tetap akurat */
  const patchGradesCache = useCallback(
    (qk: readonly unknown[], studentId: number, col: Column, parsed: number | null) => {
      queryClient.setQueryData<GradesResponse>(qk, (old) => {
        if (!old) return old
        return {
          ...old,
          rows: old.rows.map((r) => {
            if (r.studentId !== studentId) return r
            const next: GradeRow = { ...r }
            if (col.kind === 'tp') next.tpScores = { ...r.tpScores, [String(col.tp.id)]: parsed }
            else if (col.kind === 'sts') next.sts = parsed
            else next.sas = parsed
            next.recorded =
              Object.values(next.tpScores).some((v) => v !== null) ||
              next.sts !== null ||
              next.sas !== null
            return next
          }),
        }
      })
    },
    [queryClient]
  )

  /** POST /api/grades — hanya kolom aktif untuk satu siswa; field lain tak tersentuh */
  const postGrade = useCallback(
    async (studentId: number, col: Column, parsed: number | null): Promise<void> => {
      const { subjectId: subjId, semester: sem, academicYear: ay, queryKey: qk } = latestRef.current
      const record: {
        studentId: number
        tpScores?: Record<string, number | null>
        sts?: number | null
        sas?: number | null
      } = { studentId }
      if (col.kind === 'tp') record.tpScores = { [String(col.tp.id)]: parsed }
      else if (col.kind === 'sts') record.sts = parsed
      else record.sas = parsed
      await apiPost('/grades', {
        subjectId: Number(subjId),
        semester: sem,
        academicYear: ay,
        records: [record],
      })
      patchGradesCache(qk, studentId, col, parsed)
    },
    [patchGradesCache]
  )

  /**
   * Satu loop penyimpanan per siswa: kirim nilai terbaru, lalu cek ulang — bila nilai
   * berubah lagi selama proses kirim, ulangi. Konvergen saat draf = nilai server.
   */
  const runSaveLoop = useCallback(
    async (studentId: number): Promise<boolean> => {
      const { column: col } = latestRef.current
      if (!col) return true
      const row = latestRef.current.rows.find((r) => r.studentId === studentId)
      if (!row) return true
      let server = serverValueOf(col, row)
      try {
        for (;;) {
          const raw = draftsRef.current[studentId]
          if (raw === undefined) return true // draf tak ada (kolom berganti) — anggap tersinkron
          const parsed = parseDraftValue(raw)
          if (parsed === server) {
            setStatus(studentId, 'idle')
            return true
          }
          setStatus(studentId, 'saving')
          await postGrade(studentId, col, parsed)
          server = parsed
        }
      } catch {
        setStatus(studentId, 'error')
        notifySaveError()
        return false
      }
    },
    [notifySaveError, postGrade]
  )

  /** jamin satu proses kirim per siswa (single-flight) */
  const startRunner = useCallback(
    (studentId: number): Promise<boolean> => {
      const existing = inflightRef.current.get(studentId)
      if (existing) return existing // loop aktif otomatis menyimpan ulang nilai terbaru
      const p = runSaveLoop(studentId).finally(() => {
        if (inflightRef.current.get(studentId) === p) inflightRef.current.delete(studentId)
      })
      inflightRef.current.set(studentId, p)
      return p
    },
    [runSaveLoop]
  )

  /** debounce autosave ~800ms setelah nilai terakhir berubah */
  const scheduleSave = useCallback(
    (studentId: number, delay = AUTOSAVE_DELAY) => {
      const prev = timersRef.current.get(studentId)
      if (prev) clearTimeout(prev)
      timersRef.current.set(
        studentId,
        setTimeout(() => {
          timersRef.current.delete(studentId)
          void startRunner(studentId)
        }, delay)
      )
    },
    [startRunner]
  )

  function setDraftValue(studentId: number, raw: string) {
    draftsRef.current = { ...draftsRef.current, [studentId]: raw }
    setDrafts(draftsRef.current)
  }

  /** jadwalkan ulang siswa yang masih kotor (dipakai bila flush gagal agar tak ada nilai terlantar) */
  const rescheduleRemaining = useCallback(
    () => {
      const { column: col, rows: currentRows } = latestRef.current
      if (!col) return
      for (const row of currentRows) {
        const raw = draftsRef.current[row.studentId]
        if (raw === undefined) continue
        if (parseDraftValue(raw) === serverValueOf(col, row)) continue
        scheduleSave(row.studentId, 1500)
      }
    },
    [scheduleSave]
  )

  /**
   * Flush semua nilai tertunda: batalkan debounce, kirim sekarang, tunggu selesai.
   * Mengembalikan false bila ada yang gagal (toast sudah ditampilkan).
   */
  const flush = useCallback(async (): Promise<boolean> => {
    for (const t of timersRef.current.values()) clearTimeout(t)
    timersRef.current.clear()
    const { column: col, rows: currentRows, subjectId: subjId } = latestRef.current
    if (!col || !subjId) return true
    const jobs: Promise<boolean>[] = []
    for (const row of currentRows) {
      const inflight = inflightRef.current.get(row.studentId)
      if (inflight) {
        jobs.push(inflight)
        continue
      }
      const raw = draftsRef.current[row.studentId]
      if (raw === undefined) continue // tidak diedit
      if (parseDraftValue(raw) === serverValueOf(col, row)) continue // kembali ke nilai server → batal
      jobs.push(startRunner(row.studentId))
    }
    if (!jobs.length) return true
    const results = await Promise.all(jobs)
    const ok = results.every(Boolean)
    if (!ok) rescheduleRemaining()
    return ok
  }, [rescheduleRemaining, startRunner])

  /* paparkan flush ke induk (grades-workspace) agar bisa dipanggil sebelum berpindah mode */
  useEffect(() => {
    if (flushRef) flushRef.current = flush
  }, [flush, flushRef])

  /* saat komponen ditutup mendadak (pindah modul dsb.) — nilai yang baru diketik tetap dikirim */
  useEffect(() => {
    return () => {
      const { column: col, rows: currentRows, subjectId: subjId } = latestRef.current
      if (!col || !subjId) return
      for (const row of currentRows) {
        if (inflightRef.current.has(row.studentId)) continue // sedang dikirim — biarkan selesai
        const raw = draftsRef.current[row.studentId]
        if (raw === undefined) continue
        if (parseDraftValue(raw) === serverValueOf(col, row)) continue
        void startRunner(row.studentId)
      }
    }
  }, [startRunner])

  /* ---------------- interaksi ---------------- */

  function handleInput(studentId: number, raw: string) {
    setDraftValue(studentId, sanitizeScoreInput(raw))
    scheduleSave(studentId)
  }

  async function handleSelectColumn(next: Column) {
    if (!column || columnKey(next) === columnKey(column) || flushing) return
    setFlushing(true)
    const ok = await flush()
    setFlushing(false)
    if (!ok) return // gagal menyimpan — tetap di kolom lama agar nilai tidak hilang
    setColumn(next)
  }

  async function handleClassChange(next: string) {
    if (next === classId || flushing) return
    setFlushing(true)
    const ok = await flush()
    setFlushing(false)
    if (!ok) return
    onClassChange(next)
  }

  async function handleSubjectChange(next: string) {
    if (next === subjectId || flushing) return
    setFlushing(true)
    const ok = await flush()
    setFlushing(false)
    if (!ok) return
    onSubjectChange(next)
  }

  async function handleExit() {
    if (flushing) return
    setFlushing(true)
    const ok = await flush()
    setFlushing(false)
    if (!ok) return
    onExit()
  }

  /* navigasi keyboard ala spreadsheet — satu kolom, pindah baris */
  function focusRow(idx: number) {
    const el = inputRefs.current[idx]
    if (el) {
      el.focus()
      el.select()
      el.scrollIntoView({ block: 'nearest' })
    }
  }

  function handleRowKeyDown(e: React.KeyboardEvent<HTMLInputElement>, idx: number) {
    const total = rows.length
    if (!total) return
    if (e.key === 'Enter') {
      e.preventDefault()
      focusRow(e.shiftKey ? (idx - 1 + total) % total : (idx + 1) % total)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (idx < total - 1) focusRow(idx + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (idx > 0) focusRow(idx - 1)
    }
  }

  /* ---------------- hitungan progres ---------------- */

  const subjectLabel = subjects.find((s) => String(s.id) === subjectId)?.name ?? 'mapel ini'
  const classLabel = classes.find((c) => String(c.id) === classId)?.name ?? ''

  const filledCount = useMemo(() => {
    if (!column) return 0
    let n = 0
    for (const r of rows) {
      const raw = drafts[r.studentId] ?? serverString(column, r)
      if (parseDraftValue(raw) !== null) n++
    }
    return n
  }, [rows, drafts, column])

  const total = rows.length
  const pct = total ? Math.round((filledCount / total) * 100) : 0
  const allFilled = total > 0 && filledCount === total

  const statusList = Object.values(statuses)
  const anySaving = statusList.includes('saving')
  const anyError = statusList.includes('error')

  /* ---------------- render ---------------- */

  const headerCard = (
    <div className="mb-3 rounded-2xl border border-green-200/80 bg-gradient-to-br from-green-50/90 to-card p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-600 text-white shadow-md shadow-green-600/25">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-800">Input Cepat</p>
            <p className="text-xs text-muted-foreground">
              fokus satu kolom · disimpan otomatis{' '}
              <HandwrittenText className="text-xs text-green-600">tanpa perlu tombol simpan</HandwrittenText>
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExit}
          disabled={flushing}
          className="h-11 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted sm:h-9"
          title="Kembali ke tampilan tabel"
        >
          <Table2 className="h-4 w-4" />
          <span className="hidden sm:inline">Lihat Tabel</span>
        </Button>
      </div>
    </div>
  )

  const selectorCard = (
    <div className="mb-3 rounded-2xl border border-border/80 bg-card p-2.5 shadow-sm">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <Select value={classId} onValueChange={handleClassChange} disabled={flushing}>
          <SelectTrigger
            className="h-11 w-full rounded-xl border-border bg-background text-sm font-medium sm:w-[170px]"
            aria-label="Pilih kelas"
          >
            <SelectValue placeholder="Pilih Kelas" />
          </SelectTrigger>
          <SelectContent>
            {classes.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                Kelas {c.name} ({c.studentCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={subjectId} onValueChange={handleSubjectChange} disabled={flushing}>
          <SelectTrigger
            className="h-11 w-full rounded-xl border-border bg-background text-sm font-medium sm:w-[230px]"
            aria-label="Pilih mata pelajaran"
          >
            <SelectValue placeholder="Mata Pelajaran" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>
                {s.name} · {s.tpCount} TP
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="col-span-2 flex justify-center sm:ml-auto sm:justify-end">
          <Badge className="rounded-lg bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
            Semester {semester} ({semester === '1' ? 'Ganjil' : 'Genap'}) · TA {academicYear}
          </Badge>
        </div>
      </div>
    </div>
  )

  if (!tps.length) {
    return (
      <div>
        {headerCard}
        {selectorCard}
        <EmptyState
          icon={ListPlus}
          title={`Belum ada TP untuk ${subjectLabel}`}
          desc="TP (Tujuan Pembelajaran) menjadi kolom nilai sumatif. Tambahkan TP terlebih dahulu, lalu kembali ke mode ini untuk input cepat."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                size="sm"
                className="h-11 gap-1.5 rounded-xl bg-green-600 text-white hover:bg-green-700 sm:h-9"
                onClick={onAddTp}
              >
                <Plus className="h-4 w-4" /> Tambah TP
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-11 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted sm:h-9"
                onClick={onManageSubjects}
              >
                <BookOpenCheck className="h-4 w-4" /> Kelola Mapel
              </Button>
            </div>
          }
        />
      </div>
    )
  }

  if (!rows.length) {
    return (
      <div>
        {headerCard}
        {selectorCard}
        <EmptyState
          icon={Users}
          title={classLabel ? `Belum ada siswa di kelas ${classLabel}` : 'Belum ada siswa di kelas ini'}
          desc="Pilih kelas lain di atas, atau tambahkan siswa terlebih dahulu lewat menu Buku Induk."
        />
      </div>
    )
  }

  if (!column) return null // satu frame transisi sebelum TP pertama terpilih otomatis

  return (
    <div>
      {headerCard}
      {selectorCard}

      {/* Bar kolom + progres — menempel di bawah topbar saat daftar siswa digulir */}
      <div className="sticky top-14 z-20 mb-3 rounded-2xl border border-border/80 bg-card/95 p-2.5 shadow-sm backdrop-blur">
        {/* chips kolom */}
        <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tps.map((tp) => {
            const col: Column = { kind: 'tp', tp }
            const active = column.kind === 'tp' && column.tp.id === tp.id
            const filled = rows.filter((r) =>
              active
                ? parseDraftValue(drafts[r.studentId] ?? serverString(col, r)) !== null
                : serverValueOf(col, r) !== null
            ).length
            return (
              <ColumnChip
                key={tp.id}
                active={active}
                label={`TP ${tp.order + 1}`}
                title={tp.title}
                filled={filled}
                total={total}
                disabled={flushing}
                onClick={() => void handleSelectColumn(col)}
              />
            )
          })}
          {(['sts', 'sas'] as const).map((k) => {
            const col: Column = { kind: k }
            const active = column.kind === k
            const filled = rows.filter((r) =>
              active
                ? parseDraftValue(drafts[r.studentId] ?? serverString(col, r)) !== null
                : serverValueOf(col, r) !== null
            ).length
            return (
              <ColumnChip
                key={k}
                active={active}
                label={SUMATIF_LABEL[k]}
                title={k === 'sts' ? 'Asesmen Sumatif Tengah Semester' : 'Asesmen Sumatif Akhir Semester'}
                filled={filled}
                total={total}
                disabled={flushing}
                onClick={() => void handleSelectColumn(col)}
              />
            )
          })}
        </div>

        {/* ringkasan kolom aktif + progres */}
        <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
          <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600">
            <span className="shrink-0 rounded-lg bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700">
              {columnLabel(column)}
            </span>
            <span className="truncate text-muted-foreground" title={columnLongTitle(column)}>
              {columnLongTitle(column)}
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-2.5">
            {allFilled ? (
              <HandwrittenText className="text-sm font-semibold text-green-600">
                semua nilai lengkap, mantap! ✓
              </HandwrittenText>
            ) : (
              <span className="text-xs font-semibold tabular-nums text-slate-600">
                {filledCount}/{total} <span className="font-normal text-muted-foreground">terisi</span>
              </span>
            )}
            {anyError ? (
              <span className="flex items-center gap-1 text-[11px] font-medium text-amber-600" title="Ada nilai yang gagal tersimpan">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">belum tersimpan</span>
              </span>
            ) : anySaving ? (
              <span className="flex items-center gap-1 text-[11px] font-medium text-green-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">menyimpan…</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground" title="Nilai disimpan otomatis — status unggah ada di ikon awan">
                <Check className="h-3.5 w-3.5 text-green-500" />
                <span className="hidden sm:inline">simpan otomatis</span>
              </span>
            )}
          </div>
        </div>

        {/* bar progres */}
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-green-100/70" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300 ease-out',
              allFilled ? 'bg-green-600' : 'bg-green-500'
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* daftar siswa — satu input besar per baris */}
      <div className="space-y-2 pb-2">
        {rows.map((r, i) => {
          const raw = drafts[r.studentId] ?? serverString(column, r)
          const filled = parseDraftValue(raw) !== null
          const status = statuses[r.studentId]
          return (
            <motion.div
              key={r.studentId}
              variants={rowVariants}
              initial="hidden"
              animate="show"
              transition={{ delay: Math.min(i * 0.025, 0.35) }}
              className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-2.5 pr-3 shadow-sm sm:px-4"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold tabular-nums text-slate-500">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{r.name}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{r.nis}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {status === 'error' ? (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500"
                    title="Gagal tersimpan — ubah nilainya untuk mencoba lagi"
                    aria-label={`Nilai ${r.name} belum tersimpan`}
                  />
                ) : status === 'saving' ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-green-600" aria-label="Menyimpan" />
                ) : filled ? (
                  <Check className="h-4 w-4 shrink-0 text-green-500" aria-label="Sudah terisi" />
                ) : null}
                <input
                  ref={(el) => {
                    inputRefs.current[i] = el
                  }}
                  type="text"
                  inputMode="decimal"
                  value={raw}
                  onChange={(e) => handleInput(r.studentId, e.target.value)}
                  onKeyDown={(e) => handleRowKeyDown(e, i)}
                  onFocus={(e) => e.currentTarget.select()}
                  placeholder="–"
                  disabled={flushing}
                  aria-label={`Nilai ${columnLabel(column)} — ${r.name}`}
                  className={cn(
                    'h-11 w-[88px] shrink-0 rounded-xl border text-center text-base font-semibold tabular-nums transition-all placeholder:text-slate-300 focus:border-green-400 focus:outline-none focus:ring-2 focus:ring-green-100',
                    filled
                      ? 'border-green-300 bg-green-50/60 text-slate-800'
                      : 'border-border bg-white text-slate-800'
                  )}
                />
              </div>
            </motion.div>
          )
        })}
        <p className="px-1 pt-1 text-center text-[11px] text-muted-foreground">
          Ketik nilai (0–100, boleh koma) — pindah baris dengan{' '}
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold">Enter</kbd>
          . Nilai disimpan otomatis.
        </p>
      </div>
    </div>
  )
}

/* ---------------- chip kolom ---------------- */

function ColumnChip({
  active,
  label,
  title,
  filled,
  total,
  disabled,
  onClick,
}: {
  active: boolean
  label: string
  title: string
  filled: number
  total: number
  disabled?: boolean
  onClick: () => void
}) {
  const complete = filled >= total && total > 0
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={title}
      className={cn(
        'flex min-h-[52px] w-[150px] shrink-0 flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60',
        active
          ? 'border-green-600 bg-green-600 text-white shadow-md shadow-green-600/25'
          : 'border-border/80 bg-card text-slate-700 hover:border-green-300 hover:bg-green-50/40'
      )}
    >
      <span className="flex w-full items-center gap-1.5">
        <span className="text-xs font-bold">{label}</span>
        <span
          className={cn(
            'ml-auto text-[10px] font-semibold tabular-nums',
            active ? 'text-white/85' : complete ? 'text-green-600' : 'text-slate-400'
          )}
        >
          {filled}/{total}
        </span>
      </span>
      <span
        className={cn(
          'w-full truncate text-[10px] leading-tight',
          active ? 'text-white/75' : 'text-muted-foreground'
        )}
      >
        {title}
      </span>
    </button>
  )
}
