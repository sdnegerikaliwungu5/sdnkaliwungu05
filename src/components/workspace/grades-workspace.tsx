'use client'

import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  BookOpenCheck,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Info,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Save,
  Star,
  Table2,
  TrendingUp,
  Trash2,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete, qs } from '@/lib/api'
import { finalGrade, tpAverage, fmtScore, type RaporWeights, DEFAULT_WEIGHTS } from '@/lib/grade-math'
import { PageHeader } from '@/components/shared/page-header'
import { QuickInputView } from '@/components/grades/input-quick'
import { StatRow } from '@/components/shared/stat-card'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { HandwrittenText } from '@/components/ui/doodles'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

interface SubjectItem {
  id: number
  name: string
  category?: string
  order: number
  tpCount: number
}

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

interface GradesResponse {
  subject: { id: number; name: string }
  semester: string
  academicYear: string
  tps: TpItem[]
  rows: GradeRow[]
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

/** draf per siswa: string agar sel kosong & desimal terasa natural saat mengetik */
interface Draft {
  tp: Record<string, string>
  sts: string
  sas: string
}

const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
}

function draftFromRow(r: GradeRow, o?: Draft): Draft {
  return {
    tp: Object.fromEntries(
      Object.entries(r.tpScores).map(([k, v]) => [k, o?.tp[k] ?? (v === null ? '' : String(v))])
    ),
    sts: o?.sts ?? (r.sts === null ? '' : String(r.sts)),
    sas: o?.sas ?? (r.sas === null ? '' : String(r.sas)),
  }
}

/** parse "87,5" / "87.5" → 87.5 ; "" → null */
function parseDraftValue(v: string): number | null {
  const t = v.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  if (!Number.isFinite(n)) return null
  return Math.min(100, Math.max(0, n))
}

function draftFinal(d: Draft, weights: RaporWeights = DEFAULT_WEIGHTS): number | null {
  return finalGrade(
    {
      tpValues: Object.values(d.tp).map(parseDraftValue),
      sts: parseDraftValue(d.sts),
      sas: parseDraftValue(d.sas),
    },
    weights
  )
}

function computeStats(rows: GradeRow[], tps: TpItem[], overrides: Record<number, Draft>, weights: RaporWeights = DEFAULT_WEIGHTS) {
  const drafts = rows.map((r) => draftFromRow(r, overrides[r.studentId]))
  const finals = drafts.map((d) => draftFinal(d, weights))
  const withFinal = finals.filter((v): v is number => v !== null)
  const avg = withFinal.length ? withFinal.reduce((a, b) => a + b, 0) / withFinal.length : null
  const expectedCells = tps.length + 2 // TP + ASTS + ASAS
  const incomplete = drafts.filter((d) => {
    const cells = [...Object.values(d.tp), d.sts, d.sas]
    return cells.some((c) => c === '')
  }).length
  return {
    total: rows.length,
    avg,
    incomplete,
    expectedCells,
    excellent: withFinal.filter((v) => v >= 90).length,
  }
}

function computeChangedRows(rows: GradeRow[], overrides: Record<number, Draft>): GradeRow[] {
  const same = (client: string, server: number | null) => client === (server === null ? '' : String(server))
  return rows.filter((r) => {
    const d = draftFromRow(r, overrides[r.studentId])
    return (
      Object.entries(r.tpScores).some(([tpId, server]) => !same(d.tp[tpId] ?? '', server)) ||
      !same(d.sts, r.sts) ||
      !same(d.sas, r.sas)
    )
  })
}

/** label singkat kolom sumatif — ASTS (Asesmen Sumatif Tengah Semester) & ASAS (Asesmen Sumatif Akhir Semester) */
const SUMATIF_LABEL = { sts: 'ASTS', sas: 'ASAS' } as const

function gradeBadgeClass(v: number | null): string {
  if (v === null) return 'bg-slate-100 text-slate-400'
  if (v >= 85) return 'bg-green-100 text-green-700'
  if (v >= 70) return 'bg-sky-100 text-sky-700'
  if (v >= 60) return 'bg-amber-100 text-amber-700'
  return 'bg-red-100 text-red-700'
}

/* ---------------- workspace ---------------- */

export function GradesWorkspace() {
  const queryClient = useQueryClient()

  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [editMode, setEditMode] = useState(false)
  /** mode tampilan: 'tabel' (spreadsheet TP) | 'input' (input cepat fokus satu kolom) */
  const [mode, setMode] = useState<'tabel' | 'input'>('tabel')
  /** diisi QuickInputView — dipakai untuk mem-flush autosave sebelum keluar mode input */
  const quickFlushRef = useRef<(() => Promise<boolean>) | null>(null)
  /** draf nilai: override per kelas+mapel+semester agar tidak perlu efek sinkronisasi */
  const [draftOverrides, setDraftOverrides] = useState<{
    key: string
    values: Record<number, Draft>
  }>({ key: '', values: {} })

  /** dialog: kelola mapel */
  const [manageOpen, setManageOpen] = useState(false)
  /** dialog: tambah/edit TP */
  const [tpDialog, setTpDialog] = useState<{ mode: 'add' | 'edit'; tp?: TpItem } | null>(null)
  /** dialog: hapus TP / mapel */
  const [deleteDialog, setDeleteDialog] = useState<
    { kind: 'tp'; tp: TpItem; nilai: number } | { kind: 'subject'; subject: SubjectItem; tp: number; nilai: number } | null
  >(null)
  /** dialog: buang perubahan saat keluar mode edit */
  const [discardDialog, setDiscardDialog] = useState(false)

  const importInputRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)

  /* fokus sel seperti excel — input desktop & mobile mendaftar ref dengan key sama;
     simpan daftar lalu fokuskan elemen yang benar-benar terlihat */
  const cellRefs = useRef(new Map<string, HTMLInputElement[]>())

  function registerCellRef(studentId: number, col: string, el: HTMLInputElement | null) {
    const key = `${studentId}:${col}`
    if (el) {
      const list = cellRefs.current.get(key) ?? []
      if (!list.includes(el)) cellRefs.current.set(key, [...list, el])
    } else {
      // seluruh input key ini unmount bersamaan (toggle mode edit) — aman dihapus
      cellRefs.current.delete(key)
    }
  }

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const settingsQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolSettings>('/settings'),
  })
    const weightsQ = useQuery({
    queryKey: ['rapor-config'],
    queryFn: () => apiGet<RaporWeights>('/report-cards/config'),
  })
  const weights = weightsQ.data ?? DEFAULT_WEIGHTS

  const semester = settingsQ.data?.semester ?? '1'
  const academicYear = settingsQ.data?.academicYear ?? '2025/2026'

  const effectiveClassId = classId || (classesQ.data?.length ? String(classesQ.data[0].id) : '')
  const subjectsQ = useQuery({
    queryKey: ['subjects', effectiveClassId],
    queryFn: () => apiGet<SubjectItem[]>(`/subjects${qs({ classId: effectiveClassId })}`),
    enabled: !!effectiveClassId,
  })
  const effectiveSubjectId =
    subjectId && subjectsQ.data?.some((s) => String(s.id) === subjectId)
      ? subjectId
      : subjectsQ.data?.length
        ? String(subjectsQ.data[0].id)
        : ''

  const gradesQ = useQuery({
    queryKey: ['grades', effectiveClassId, effectiveSubjectId, semester, academicYear],
    queryFn: () =>
      apiGet<GradesResponse>(
        `/grades${qs({ classId: effectiveClassId, subjectId: effectiveSubjectId, semester, year: academicYear })}`
      ),
    enabled: !!effectiveClassId && !!effectiveSubjectId,
  })

  const rows = gradesQ.data?.rows ?? []
  const tps = gradesQ.data?.tps ?? []
  const activeClass = classesQ.data?.find((c) => String(c.id) === effectiveClassId)
  const activeSubject = subjectsQ.data?.find((s) => String(s.id) === effectiveSubjectId)

  const sheetKey = `${effectiveClassId}|${effectiveSubjectId}|${semester}|${academicYear}`
  const overrides = draftOverrides.key === sheetKey ? draftOverrides.values : {}

  function updateDraft(studentId: number, key: string, value: string) {
    // key: `tp:<tpId>` | `sts` | `sas`
    setDraftOverrides((prev) => {
      const base = prev.key === sheetKey ? prev.values : {}
      const row = rows.find((r) => r.studentId === studentId)
      const current = draftFromRow(row ?? ({ tpScores: {} } as GradeRow), base[studentId])
      if (key.startsWith('tp:')) current.tp[key.slice(3)] = value
      else if (key === 'sts') current.sts = value
      else current.sas = value
      return { key: sheetKey, values: { ...base, [studentId]: current } }
    })
  }

  /* ---- stats & perubahan ---- */

  const stats = useMemo(() => computeStats(rows, tps, overrides, weights), [rows, tps, overrides, weights])
  const changedRows = useMemo(() => computeChangedRows(rows, overrides), [rows, overrides])
  const hasDraftChanges = editMode && changedRows.length > 0

  /* ---- navigasi sel ala excel ---- */

  const cellOrder = useMemo(() => {
    const cols = [...tps.map((t) => `tp:${t.id}`), 'sts', 'sas']
    return rows.flatMap((r) => cols.map((c) => ({ studentId: r.studentId, col: c })))
  }, [rows, tps])

  function focusCell(studentId: number, col: string) {
    const list = cellRefs.current.get(`${studentId}:${col}`) ?? []
    const el = list.find((x) => x.offsetParent !== null) ?? list[0]
    if (el) {
      el.focus()
      el.select()
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }

  function handleCellKeyDown(e: React.KeyboardEvent<HTMLInputElement>, studentId: number, col: string) {
    const idx = cellOrder.findIndex((c) => c.studentId === studentId && c.col === col)
    if (idx === -1) return
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      const next = cellOrder[idx + 1]
      if (next) focusCell(next.studentId, next.col)
    } else if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault()
      const prev = cellOrder[idx - 1]
      if (prev) focusCell(prev.studentId, prev.col)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = cellOrder.find((c, i) => i > idx && c.col === col)
      if (next) focusCell(next.studentId, next.col)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const candidates = cellOrder.filter((c, i) => i < idx && c.col === col)
      const prev = candidates[candidates.length - 1]
      if (prev) focusCell(prev.studentId, prev.col)
    }
  }

  /* ---- simpan ---- */

  const saveMutation = useMutation({
    mutationFn: (records: {
      studentId: number
      tpScores: Record<string, number | null>
      sts: number | null
      sas: number | null
    }[]) =>
      apiPost<{ success: boolean; saved: number }>('/grades', {
        subjectId: Number(effectiveSubjectId),
        semester,
        academicYear,
        records,
      }),
    onSuccess: (res) => {
      toast.success(`Nilai ${activeSubject?.name ?? ''} kelas ${activeClass?.name ?? ''} tersimpan`, {
        description: `Semester ${semester} · TA ${academicYear} · ${res.saved} siswa`,
      })
      // bersihkan draf, TETAP di mode edit — guru bisa lanjut mengisi nilai
      // dan tombol "Simpan Nilai" tetap tersedia
      setDraftOverrides({ key: '', values: {} })
      queryClient.invalidateQueries({ queryKey: ['grades'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan nilai')
    },
  })

  function handleSave() {
    if (!rows.length) {
      toast.info('Tidak ada data nilai')
      return
    }
    if (!changedRows.length) {
      toast.info('Belum ada perubahan nilai untuk disimpan')
      return
    }
    saveMutation.mutate(
      changedRows.map((r) => {
        const d = draftFromRow(r, overrides[r.studentId])
        return {
          studentId: r.studentId,
          tpScores: Object.fromEntries(Object.entries(d.tp).map(([k, v]) => [k, parseDraftValue(v)])),
          sts: parseDraftValue(d.sts),
          sas: parseDraftValue(d.sas),
        }
      })
    )
  }

  function requestExitEdit() {
    if (changedRows.length > 0) setDiscardDialog(true)
    else {
      setDraftOverrides({ key: '', values: {} })
      setEditMode(false)
    }
  }

  function enterEditForStudent(studentId: number) {
    setEditMode(true)
    // fokus ke sel kosong pertama pada baris siswa tsb (atau sel pertama)
    const student = rows.find((r) => r.studentId === studentId)
    const d = draftFromRow(student ?? ({ tpScores: {} } as GradeRow), overrides[studentId])
    setTimeout(() => {
      const cols = [...tps.map((t) => `tp:${t.id}`), 'sts', 'sas']
      const firstEmpty = cols.find((c) => {
        if (c.startsWith('tp:')) return d.tp[c.slice(3)] === ''
        if (c === 'sts') return d.sts === ''
        return d.sas === ''
      })
      focusCell(studentId, firstEmpty ?? cols[0])
    }, 60)
  }

  /** masuk mode tabel + langsung edit — flush dulu autosave mode input cepat */
  async function handleEnterTableEdit() {
    const flushQuick = quickFlushRef.current
    if (flushQuick) {
      const ok = await flushQuick()
      if (!ok) return // autosave gagal — tetap di mode input agar nilai tidak hilang
    }
    setMode('tabel')
    setEditMode(true)
  }

  /* ---- ekspor / import excel ---- */

  async function handleExport() {
    if (!rows.length) {
      toast.info('Tidak ada data untuk diekspor')
      return
    }
    try {
      const res = await fetch(
        `/api/grades/export${qs({ classId: effectiveClassId, subjectId: effectiveSubjectId, semester, year: academicYear })}`
      )
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error((body as { error?: string })?.error || 'Gagal mengekspor nilai')
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') ?? ''
      const m = disposition.match(/filename="(.+)"/)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = m?.[1] ?? 'nilai.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('File Excel berhasil diunduh', {
        description: 'File ini juga bisa diedit lalu di-import kembali.',
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengekspor nilai')
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // agar file yang sama bisa dipilih ulang
    if (!file) return
    setImporting(true)
    try {
      const fd = new FormData()
      fd.append('classId', effectiveClassId)
      fd.append('subjectId', effectiveSubjectId)
      fd.append('semester', semester)
      fd.append('year', academicYear)
      fd.append('file', file)
      const res = await fetch('/api/grades/import', { method: 'POST', body: fd })
      const body = (await res.json().catch(() => ({}))) as {
        error?: string
        matched?: number
        cells?: number
        unmatched?: string[]
        unmatchedCount?: number
      }
      if (!res.ok) throw new Error(body.error || 'Gagal mengimpor nilai')
      toast.success(`Import berhasil — ${body.matched} siswa diperbarui (${body.cells} nilai)`)
      if (body.unmatchedCount) {
        toast.warning(`${body.unmatchedCount} baris tidak dikenali`, {
          description: `NIS tidak ada di kelas ini: ${body.unmatched?.slice(0, 5).join(', ')}${body.unmatchedCount > 5 ? '…' : ''}`,
        })
      }
      setDraftOverrides({ key: '', values: {} })
      setEditMode(false)
      queryClient.invalidateQueries({ queryKey: ['grades'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengimpor nilai')
    } finally {
      setImporting(false)
    }
  }

  /* ---- mutasi TP & mapel ---- */

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['subjects'] })
    queryClient.invalidateQueries({ queryKey: ['grades'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    queryClient.invalidateQueries({ queryKey: ['report-cards'] })
  }

  const saveTpMutation = useMutation({
    mutationFn: (payload: { title: string; tpId?: number }) =>
      payload.tpId
        ? apiPatch<TpItem>(`/tps/${payload.tpId}`, { title: payload.title })
        : apiPost<TpItem>('/tps', { classId: Number(effectiveClassId), subjectId: Number(effectiveSubjectId), title: payload.title }),
    onSuccess: (tp, vars) => {
      toast.success(
        vars.tpId ? `TP ${tp.order + 1} diperbarui` : `TP ${tp.order + 1} ditambahkan — kolom nilai baru siap diisi`
      )
      setTpDialog(null)
      invalidateAll()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Gagal menyimpan TP'),
  })

  const deleteTpMutation = useMutation({
    mutationFn: (tpId: number) => apiDelete<{ deleted: { nilai: number } }>(`/tps/${tpId}`),
    onSuccess: () => {
      toast.success('TP dan nilai sumatifnya dihapus')
      setDeleteDialog(null)
      invalidateAll()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Gagal menghapus TP'),
  })

  const deleteSubjectMutation = useMutation({
    mutationFn: (subjectIdToDelete: number) =>
      apiDelete<{ deleted: { tp: number; nilai: number } }>(`/subjects/${subjectIdToDelete}?classId=${effectiveClassId}`),
    onSuccess: (_res, subjectIdToDelete) => {
      toast.success('Mata pelajaran dilepas dari kelas ini')
      setDeleteDialog(null)
      if (String(subjectIdToDelete) === effectiveSubjectId) setSubjectId('')
      invalidateAll()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Gagal menghapus mata pelajaran'),
  })

  /* ---------------- render ---------------- */

  const saveDisabled = saveMutation.isPending || !rows.length
  const controlsLocked = editMode

  const gradesEmpty = !gradesQ.isPending && (!rows.length || !tps.length)

  return (
    <div className={cn(editMode ? 'pb-48' : 'pb-24')}>
      <PageHeader moduleKey="grades" subtitle="Kelola mata pelajaran, TP, dan nilai sumatif siswa">
        <input
          ref={importInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={handleImportFile}
          aria-label="Pilih file Excel untuk diimpor"
        />
        {/* Menu Excel — import & ekspor dalam satu tempat agar header tetap ringkas */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              disabled={controlsLocked || !rows.length || !tps.length}
              className="h-9 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden sm:inline">Excel</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 rounded-xl">
            <DropdownMenuItem
              onClick={handleExport}
              disabled={controlsLocked || !rows.length || !tps.length}
              className="cursor-pointer gap-2 rounded-lg"
            >
              <Download className="h-4 w-4" /> Ekspor ke Excel
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => importInputRef.current?.click()}
              disabled={controlsLocked || importing || mode === 'input' || !rows.length || !tps.length}
              className="cursor-pointer gap-2 rounded-lg"
              title={mode === 'input' ? 'Keluar dari mode input cepat dulu untuk mengimpor Excel' : undefined}
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Import dari Excel
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {editMode ? (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={requestExitEdit}
              className="h-9 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Batal</span>
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saveDisabled}
              className="h-9 gap-1.5 rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/20 transition-all hover:-translate-y-0.5 hover:bg-green-700 hover:shadow-xl hover:shadow-green-600/30"
            >
              {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan Nilai
            </Button>
          </>
        ) : mode === 'input' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleEnterTableEdit}
            className="h-9 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
            title="Edit semua kolom sekaligus dalam tabel"
          >
            <Pencil className="h-4 w-4" />
            <span className="hidden sm:inline">Edit Tabel</span>
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditMode(true)}
              disabled={!rows.length || !tps.length}
              className="h-9 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted"
              title="Edit semua kolom sekaligus dalam tabel"
            >
              <Table2 className="h-4 w-4" />
              <span className="hidden sm:inline">Edit Tabel</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setMode('input')}
              className="h-9 gap-1.5 rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/20 transition-all hover:-translate-y-0.5 hover:bg-green-700 hover:shadow-xl hover:shadow-green-600/30"
              title="Mode input fokus satu kolom — cocok saat mengajar"
            >
              <Zap className="h-4 w-4" />
              Input Nilai
            </Button>
          </>
        )}
      </PageHeader>

      {/* Stats — hanya mode tabel */}
      {mode === 'tabel' && (
        <StatRow
          items={[
            {
              label: 'Jumlah Siswa',
              value: stats.total,
              sub: `kelas ${activeClass?.name ?? '…'} · ${activeSubject?.name ?? '…'}`,
              icon: Users,
              chip: 'bg-green-100 text-green-700',
            },
            {
              label: 'Rata-rata Kelas',
              value: fmtScore(stats.avg),
              sub: 'dari nilai akhir yang terisi',
              icon: TrendingUp,
              chip: 'bg-sky-100 text-sky-700',
            },
            {
              label: 'Nilai Belum Lengkap',
              value: stats.incomplete,
              sub: `siswa · ${tps.length} TP + ASTS + ASAS`,
              icon: AlertTriangle,
              chip: 'bg-amber-100 text-amber-700',
            },
            {
              label: 'Nilai ≥ 90',
              value: stats.excellent,
              sub: 'siswa berprestasi',
              icon: Star,
              chip: 'bg-violet-100 text-violet-700',
            },
          ]}
        />
      )}

      {/* Filter bar — hanya mode tabel (mode input punya pemilih kelas/mapel sendiri) */}
      {mode === 'tabel' && (
        <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <Select value={effectiveClassId} onValueChange={setClassId} disabled={controlsLocked}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[150px]" aria-label="Pilih kelas">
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
        <Select value={effectiveSubjectId} onValueChange={setSubjectId} disabled={controlsLocked}>
          <SelectTrigger className="h-10 w-full rounded-xl border-border bg-background sm:w-[210px]" aria-label="Pilih mata pelajaran">
            <SelectValue placeholder="Mata Pelajaran" />
          </SelectTrigger>
          <SelectContent>
            {subjectsQ.data?.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>
                {s.name} · {s.tpCount} TP
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setManageOpen(true)}
          disabled={controlsLocked}
          className="h-10 gap-1.5 rounded-xl border-dashed border-green-300 bg-green-50/50 text-green-700 hover:bg-green-50"
        >
          <BookOpenCheck className="h-4 w-4" />
          Kelola Mapel
        </Button>
        <div className="flex flex-1 items-center justify-end">
          <Badge className="rounded-lg bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
            Semester {semester} ({semester === '1' ? 'Ganjil' : 'Genap'}) · TA {academicYear}
          </Badge>
        </div>
        </div>
      )}

      {/* Konten */}
      {subjectsQ.isPending || gradesQ.isPending ? (
        <TableSkeleton rows={6} />
      ) : !subjectsQ.data?.length ? (
        <EmptyState
          icon={BookOpenCheck}
          title="Belum ada mata pelajaran"
          desc="Tambahkan mata pelajaran terlebih dahulu — setelah itu Anda bisa menambahkan TP dan mengisi nilai."
          action={
            <Button size="sm" className="gap-1.5 rounded-xl bg-green-600 text-white hover:bg-green-700" onClick={() => setManageOpen(true)}>
              <Plus className="h-4 w-4" /> Tambah Mata Pelajaran
            </Button>
          }
        />
      ) : mode === 'input' ? (
        <QuickInputView
          key={sheetKey}
          classes={classesQ.data ?? []}
          subjects={subjectsQ.data ?? []}
          rows={rows}
          tps={tps}
          classId={effectiveClassId}
          subjectId={effectiveSubjectId}
          semester={semester}
          academicYear={academicYear}
          queryKey={['grades', effectiveClassId, effectiveSubjectId, semester, academicYear]}
          onClassChange={setClassId}
          onSubjectChange={setSubjectId}
          onExit={() => setMode('tabel')}
          onAddTp={() => setTpDialog({ mode: 'add' })}
          onManageSubjects={() => setManageOpen(true)}
          flushRef={quickFlushRef}
        />
      ) : !tps.length ? (
        <EmptyState
          icon={ListPlus}
          title={`Belum ada TP untuk ${activeSubject?.name ?? 'mapel ini'}`}
          desc="TP (Tujuan Pembelajaran) menjadi kolom nilai sumatif. Tambahkan TP pertama untuk mulai mengisi nilai."
          action={
            <Button size="sm" className="gap-1.5 rounded-xl bg-green-600 text-white hover:bg-green-700" onClick={() => setTpDialog({ mode: 'add' })}>
              <Plus className="h-4 w-4" /> Tambah TP
            </Button>
          }
        />
      ) : gradesEmpty ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Belum ada siswa di kelas ini"
          desc="Pilih kelas lain atau tambahkan siswa terlebih dahulu lewat menu Data Siswa."
        />
      ) : (
        <>
          {/* Panel TP — daftar baris rapi; aksi edit/hapus dalam menu ⋮ agar tidak salah pencet */}
          <TpPanel
            tps={tps}
            rows={rows}
            locked={controlsLocked}
            onAdd={() => setTpDialog({ mode: 'add' })}
            onEdit={(tp) => setTpDialog({ mode: 'edit', tp })}
            onDelete={(tp) =>
              setDeleteDialog({
                kind: 'tp',
                tp,
                nilai: rows.filter((r) => r.tpScores[String(tp.id)] !== null && r.tpScores[String(tp.id)] !== undefined).length,
              })
            }
          />

          {/* Daftar nilai */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-sm font-medium text-slate-600">
              Daftar Nilai <span className="font-semibold text-green-700">{activeSubject?.name}</span> — Kelas{' '}
              {activeClass?.name ?? '-'}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Nilai akhir = rata-rata dari rata-rata TP, ASTS, dan ASAS yang sudah terisi">
              <Info className="h-3.5 w-3.5" />
              Nilai akhir = rata-rata (Rata TP · ASTS · ASAS)
            </p>
          </div>
          {stats.incomplete === 0 && !editMode ? (
            <div className="mb-3 px-1">
              <HandwrittenText className="text-sm text-green-600">semua nilai lengkap, mantap! ✓</HandwrittenText>
            </div>
          ) : null}

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left">
                    <th className="sticky left-0 z-10 bg-muted/50 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Siswa
                    </th>
                    {tps.map((tp, i) => (
                      <th
                        key={tp.id}
                        title={tp.title}
                        className="w-[72px] px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        TP {i + 1}
                      </th>
                    ))}
                    <th className="w-[72px] px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500" title="Asesmen Sumatif Tengah Semester">ASTS</th>
                    <th className="w-[72px] px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500" title="Asesmen Sumatif Akhir Semester">ASAS</th>
                    <th className="w-[92px] px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Rata TP
                    </th>
                    <th className="w-[104px] px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Nilai Akhir
                    </th>
                    {!editMode && <th className="w-[64px] px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {rows.map((r, i) => {
                    const d = draftFromRow(r, overrides[r.studentId])
                    const tpVals = tps.map((t) => parseDraftValue(d.tp[String(t.id)]))
                    const rata = tpAverage(tpVals)
                    const fin = draftFinal(d, weights)
                    return (
                      <motion.tr
                        key={r.studentId}
                        variants={rowVariants}
                        initial="hidden"
                        animate="show"
                        transition={{ delay: Math.min(i * 0.02, 0.3) }}
                        className="transition-colors hover:bg-green-50/40"
                      >
                        <td className="sticky left-0 z-10 bg-card px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'inline-block h-2 w-2 shrink-0 rounded-full',
                                r.recorded ? 'bg-green-500' : 'bg-slate-200'
                              )}
                              title={r.recorded ? 'Nilai sudah tersimpan' : 'Belum tersimpan'}
                            />
                            <div className="min-w-0 max-w-[220px]">
                              <p className="truncate font-semibold text-slate-800">{r.name}</p>
                              <p className="font-mono text-xs text-muted-foreground">{r.nis}</p>
                            </div>
                          </div>
                        </td>
                        {tps.map((t) => (
                          <td key={t.id} className="px-2 py-3 text-center">
                            {editMode ? (
                              <ScoreInput
                                value={d.tp[String(t.id)]}
                                onChange={(v) => updateDraft(r.studentId, `tp:${t.id}`, v)}
                                onKeyDown={(e) => handleCellKeyDown(e, r.studentId, `tp:${t.id}`)}
                                registerRef={(el) => registerCellRef(r.studentId, `tp:${t.id}`, el)}
                                aria-label={`Nilai TP ${t.order + 1} ${r.name}`}
                              />
                            ) : (
                              <span className="text-sm font-medium tabular-nums text-slate-700">
                                {d.tp[String(t.id)] === '' ? <span className="text-slate-300">–</span> : d.tp[String(t.id)].replace('.', ',')}
                              </span>
                            )}
                          </td>
                        ))}
                        {(['sts', 'sas'] as const).map((k) => (
                          <td key={k} className="px-2 py-3 text-center">
                            {editMode ? (
                              <ScoreInput
                                value={d[k]}
                                onChange={(v) => updateDraft(r.studentId, k, v)}
                                onKeyDown={(e) => handleCellKeyDown(e, r.studentId, k)}
                                registerRef={(el) => registerCellRef(r.studentId, k, el)}
                                aria-label={`Nilai ${SUMATIF_LABEL[k]} ${r.name}`}
                              />
                            ) : (
                              <span className="text-sm font-medium tabular-nums text-slate-700">
                                {d[k] === '' ? <span className="text-slate-300">–</span> : d[k].replace('.', ',')}
                              </span>
                            )}
                          </td>
                        ))}
                        <td className="px-2 py-3 text-center">
                          <span className="text-sm font-semibold tabular-nums text-slate-600">
                            {rata === null ? <span className="font-normal text-slate-300">–</span> : fmtScore(rata)}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-center">
                          <span
                            className={cn(
                              'inline-flex min-w-[52px] justify-center rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums',
                              gradeBadgeClass(fin)
                            )}
                          >
                            {fin ?? '–'}
                          </span>
                        </td>
                        {!editMode && (
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => enterEditForStudent(r.studentId)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-green-100 hover:text-green-700"
                              title={`Edit nilai ${r.name}`}
                              aria-label={`Edit nilai ${r.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </td>
                        )}
                      </motion.tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {rows.map((r, i) => {
              const d = draftFromRow(r, overrides[r.studentId])
              const fin = draftFinal(d, weights)
              return (
                <motion.div
                  key={r.studentId}
                  variants={rowVariants}
                  initial="hidden"
                  animate="show"
                  transition={{ delay: Math.min(i * 0.03, 0.4) }}
                  className="rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          'inline-block h-2 w-2 shrink-0 rounded-full',
                          r.recorded ? 'bg-green-500' : 'bg-slate-200'
                        )}
                        title={r.recorded ? 'Nilai sudah tersimpan' : 'Belum tersimpan'}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">{r.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{r.nis}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex min-w-[48px] justify-center rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums',
                          gradeBadgeClass(fin)
                        )}
                      >
                        {fin ?? '–'}
                      </span>
                      {!editMode && (
                        <button
                          type="button"
                          onClick={() => enterEditForStudent(r.studentId)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-green-100 hover:text-green-700"
                          title={`Edit nilai ${r.name}`}
                          aria-label={`Edit nilai ${r.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className={cn('mt-3 grid grid-cols-3 gap-2', editMode && 'grid-cols-2')}>
                    {tps.map((t) => (
                      <div key={t.id}>
                        <p className="mb-1 truncate text-[10px] font-semibold uppercase tracking-wide text-slate-400" title={t.title}>
                          TP {t.order + 1}
                        </p>
                        {editMode ? (
                          <ScoreInput
                            className="w-full"
                            value={d.tp[String(t.id)]}
                            onChange={(v) => updateDraft(r.studentId, `tp:${t.id}`, v)}
                            onKeyDown={(e) => handleCellKeyDown(e, r.studentId, `tp:${t.id}`)}
                            registerRef={(el) => registerCellRef(r.studentId, `tp:${t.id}`, el)}
                            aria-label={`Nilai TP ${t.order + 1} ${r.name}`}
                          />
                        ) : (
                          <ValueChip value={d.tp[String(t.id)]} />
                        )}
                      </div>
                    ))}
                    {(['sts', 'sas'] as const).map((k) => (
                      <div key={k}>
                        <p
                          className="mb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400"
                          title={k === 'sts' ? 'Asesmen Sumatif Tengah Semester' : 'Asesmen Sumatif Akhir Semester'}
                        >
                          {SUMATIF_LABEL[k]}
                        </p>
                        {editMode ? (
                          <ScoreInput
                            className="w-full"
                            value={d[k]}
                            onChange={(v) => updateDraft(r.studentId, k, v)}
                            onKeyDown={(e) => handleCellKeyDown(e, r.studentId, k)}
                            registerRef={(el) => registerCellRef(r.studentId, k, el)}
                            aria-label={`Nilai ${SUMATIF_LABEL[k]} ${r.name}`}
                          />
                        ) : (
                          <ValueChip value={d[k]} />
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </>
      )}

      {/* Sticky edit bar — mobile: di atas bottom nav; desktop: mengambang */}
      {editMode && (
        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-40 border-t border-green-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(22,163,74,0.08)] backdrop-blur lg:inset-x-4 lg:bottom-4 lg:rounded-2xl lg:border">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <span className="hidden h-2 w-2 animate-pulse rounded-full bg-green-500 sm:inline-block" />
              {changedRows.length > 0 ? (
                <>
                  <strong className="text-green-700">{changedRows.length}</strong> perubahan belum disimpan
                </>
              ) : (
                <>
                  Tekan <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold">Enter</kbd> untuk
                  pindah ke kolom berikutnya
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={requestExitEdit} className="h-9 rounded-xl">
                Batal
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={saveDisabled}
                className="h-9 gap-1.5 rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/20 hover:bg-green-700"
              >
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan Nilai
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <ManageSubjectsDialog
        classId={Number(effectiveClassId)}
        open={manageOpen}
        onOpenChange={setManageOpen}
        subjects={subjectsQ.data ?? []}
        locked={controlsLocked}
        onSelect={(id) => setSubjectId(String(id))}
        activeSubjectId={Number(effectiveSubjectId)}
        onRequestDelete={(subject, tp, nilai) => setDeleteDialog({ kind: 'subject', subject, tp, nilai })}
      />

      <TpDialog
        key={tpDialog ? `${tpDialog.mode}:${tpDialog.tp?.id ?? 'new'}` : 'closed'}
        state={tpDialog}
        subjectName={activeSubject?.name ?? ''}
        nextOrder={tps.length + 1}
        onClose={() => setTpDialog(null)}
        onSave={(title, tpId) => saveTpMutation.mutate({ title, tpId })}
        saving={saveTpMutation.isPending}
      />

      <ConfirmDialog
        open={!!deleteDialog}
        onOpenChange={(v) => !v && setDeleteDialog(null)}
        title={deleteDialog?.kind === 'tp' ? `Hapus TP ${deleteDialog.tp.order + 1}?` : `Lepas mapel ${deleteDialog?.kind === 'subject' ? deleteDialog.subject.name : ''} dari kelas ini?`}
        desc={
          deleteDialog?.kind === 'tp'
            ? `"${deleteDialog.tp.title}" — ${deleteDialog.nilai} nilai sumatif pada kolom ini juga akan terhapus. Tindakan tidak bisa dibatalkan.`
            : deleteDialog?.kind === 'subject'
              ? `${deleteDialog.subject.name} dilepas dari kelas ini saja. TP dan nilai tetap tersimpan dan muncul lagi bila mapel ditambahkan kembali.`
              : ''
        }
        confirmLabel="Ya, hapus"
        loading={deleteTpMutation.isPending || deleteSubjectMutation.isPending}
        onConfirm={() => {
          if (!deleteDialog) return
          if (deleteDialog.kind === 'tp') deleteTpMutation.mutate(deleteDialog.tp.id)
          else deleteSubjectMutation.mutate(deleteDialog.subject.id)
        }}
      />

      <ConfirmDialog
        open={discardDialog}
        onOpenChange={setDiscardDialog}
        title="Buang perubahan nilai?"
        desc={`${changedRows.length} siswa memiliki perubahan yang belum disimpan. Jika dilanjutkan, perubahan tersebut hilang.`}
        confirmLabel="Ya, buang"
        onConfirm={() => {
          setDraftOverrides({ key: '', values: {} })
          setEditMode(false)
          setDiscardDialog(false)
        }}
      />
    </div>
  )
}

/* ---------------- sub components ---------------- */

/** Panel daftar TP — tiap TP = satu kolom sumatif di daftar nilai.
 *  Tata letak baris lurus (tanpa kart yang membungkus acak di desktop);
 *  edit & hapus tersimpan di menu ⋮ sehingga tombol hapus tidak terpicu tak sengaja. */
function TpPanel({
  tps,
  rows,
  locked,
  onAdd,
  onEdit,
  onDelete,
}: {
  tps: TpItem[]
  rows: GradeRow[]
  locked: boolean
  onAdd: () => void
  onEdit: (tp: TpItem) => void
  onDelete: (tp: TpItem) => void
}) {
  const [open, setOpen] = useState(true)

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
      <div className="flex items-center gap-2.5 px-4 py-2.5">
        <ListPlus className="h-4 w-4 shrink-0 text-green-600" />
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tujuan Pembelajaran</p>
        <span className="rounded-md bg-green-50 px-2 py-0.5 text-[10px] font-bold tabular-nums text-green-700">
          {tps.length}
        </span>
        <p className="hidden text-[11px] text-muted-foreground sm:block">kolom sumatif di daftar nilai mengikuti daftar ini</p>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-slate-600"
          aria-expanded={open}
          aria-label={open ? 'Sembunyikan daftar TP' : 'Tampilkan daftar TP'}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', !open && '-rotate-90')} />
        </button>
      </div>

      {open && (
        <div className="border-t border-border/70">
          <div className="max-h-72 divide-y divide-border/50 overflow-y-auto">
            {tps.map((tp, i) => {
              const filled = rows.filter((r) => r.tpScores[String(tp.id)] != null).length
              return (
                <div
                  key={tp.id}
                  className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-green-50/30"
                >
                  <span className="w-12 shrink-0 rounded-lg bg-green-100 px-2 py-1 text-center text-[10px] font-bold text-green-700">
                    TP {i + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => !locked && onEdit(tp)}
                    disabled={locked}
                    className="min-w-0 flex-1 truncate text-left text-sm text-slate-600 transition-colors hover:text-green-700 disabled:cursor-not-allowed"
                    title={locked ? 'Selesaikan input nilai dulu' : tp.title}
                  >
                    {tp.title}
                  </button>
                  <span
                    className="shrink-0 text-[11px] font-medium tabular-nums text-slate-400"
                    title={`${filled} dari ${rows.length} nilai terisi`}
                  >
                    {filled}/{rows.length}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        disabled={locked}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={`Menu TP ${i + 1}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44 rounded-xl">
                      <DropdownMenuItem
                        onClick={() => onEdit(tp)}
                        disabled={locked}
                        className="cursor-pointer gap-2 rounded-lg"
                      >
                        <Pencil className="h-4 w-4" /> Edit TP
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => onDelete(tp)}
                        disabled={locked}
                        className="cursor-pointer gap-2 rounded-lg text-red-600 focus:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" /> Hapus TP…
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => !locked && onAdd()}
            disabled={locked}
            className="flex w-full items-center gap-2 border-t border-dashed border-border px-4 py-2.5 text-xs font-semibold text-green-700 transition-colors hover:bg-green-50/50 disabled:cursor-not-allowed disabled:opacity-50"
            title={locked ? 'Selesaikan input nilai dulu' : 'Tambah TP — kolom nilai baru akan muncul'}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah TP
          </button>
        </div>
      )}
    </div>
  )
}

function ValueChip({ value }: { value: string }) {
  if (value === '') return <span className="block text-center text-sm text-slate-300">–</span>
  return (
    <span className="block text-center text-sm font-medium tabular-nums text-slate-700">{value.replace('.', ',')}</span>
  )
}

function ScoreInput({
  value,
  onChange,
  onKeyDown,
  registerRef,
  className,
  ...props
}: {
  value: string
  onChange: (v: string) => void
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  registerRef?: (el: HTMLInputElement | null) => void
  className?: string
} & Omit<React.HTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'onKeyDown'>) {
  return (
    <input
      type="text"
      inputMode="decimal"
      value={value}
      onChange={(e) => {
        // hanya angka + maksimal satu pemisah desimal (koma/titik), maks 5 karakter
        let v = e.target.value.replace(/[^\d.,]/g, '')
        const sepCount = (v.match(/[.,]/g) ?? []).length
        if (sepCount > 1) {
          const first = v.search(/[.,]/)
          v = v.slice(0, first + 1) + v.slice(first + 1).replace(/[.,]/g, '')
        }
        v = v.slice(0, 5)
        // clamp 0–100 saat nilainya penuh 3 digit
        if (v.length >= 3 && /^\d{3,}$/.test(v)) v = String(Math.min(Number(v), 100))
        onChange(v)
      }}
      onKeyDown={onKeyDown}
      ref={registerRef}
      placeholder="–"
      className={cn(
        'h-9 w-16 rounded-lg border border-green-200 bg-white text-center text-sm font-medium tabular-nums text-slate-800 transition-all placeholder:text-slate-300 focus:border-green-400 focus:outline-none focus:ring-2 focus:ring-green-100',
        className
      )}
      {...props}
    />
  )
}

/** Dialog kelola mata pelajaran (tambah / ganti nama / hapus) */
function ManageSubjectsDialog({
  classId,
  open,
  onOpenChange,
  subjects,
  locked,
  onSelect,
  activeSubjectId,
  onRequestDelete,
}: {
  classId: number
  open: boolean
  onOpenChange: (v: boolean) => void
  subjects: SubjectItem[]
  locked: boolean
  onSelect: (id: number) => void
  activeSubjectId: number
  onRequestDelete: (subject: SubjectItem, tp: number, nilai: number) => void
}) {
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<'wajib' | 'mulok'>('wajib')
  const [renaming, setRenaming] = useState<SubjectItem | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameCategory, setRenameCategory] = useState<'wajib' | 'mulok'>('wajib')
  const [busy, setBusy] = useState(false)

  /** segarkan daftar mapel & data turunannya (nilai, rapor, dashboard) */
  async function refreshSubjects() {
    await queryClient.invalidateQueries({ queryKey: ['subjects'] })
    queryClient.invalidateQueries({ queryKey: ['grades'] })
    queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  async function handleAdd() {
    const name = newName.trim()
    if (!name) {
      toast.info('Tulis nama mata pelajarannya dulu')
      return
    }
    setBusy(true)
    try {
      const created = await apiPost<SubjectItem>('/subjects', { name, category: newCategory, classId })
      toast.success(`Mapel "${created.name}" ditambahkan`)
      setNewName('')
      // tunggu daftar mapel ter-refresh agar mapel baru langsung terpilih tanpa fallback ke mapel pertama
      await refreshSubjects()
      onSelect(created.id)
      onOpenChange(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menambah mapel')
    } finally {
      setBusy(false)
    }
  }

  async function handleRename() {
    if (!renaming) return
    const name = renameValue.trim()
    if (!name) {
      toast.info('Nama tidak boleh kosong')
      return
    }
    setBusy(true)
    try {
      await apiPatch(`/subjects/${renaming.id}`, { name, category: renameCategory })
      toast.success('Nama mapel diperbarui')
      setRenaming(null)
      await refreshSubjects()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah nama')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !locked && onOpenChange(v)}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base">Kelola Mata Pelajaran</DialogTitle>
          <DialogDescription>
            Daftar ini khusus kelas yang dipilih. Melepas mapel tidak menghapus TP dan nilai. Ganti nama berlaku untuk semua kelas. Mapel default diatur di Buku Induk.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {subjects.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Belum ada mata pelajaran — tambahkan di bawah.
            </p>
          )}
          {subjects.map((s) => (
            <div
              key={s.id}
              className={cn(
                'flex items-center gap-2 rounded-xl border p-2.5 transition-colors',
                s.id === activeSubjectId ? 'border-green-300 bg-green-50/50' : 'border-border/80 bg-card hover:bg-muted/40'
              )}
            >
              {renaming?.id === s.id ? (
                <>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                      className="h-9 rounded-lg text-sm"
                      maxLength={80}
                    />
                    <Select
                      value={renameCategory}
                      onValueChange={(v: string) => setRenameCategory(v === 'mulok' ? 'mulok' : 'wajib')}
                    >
                      <SelectTrigger className="h-8 rounded-lg text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="wajib">Mata Pelajaran Wajib</SelectItem>
                        <SelectItem value="mulok">Muatan Lokal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button size="sm" className="h-9 shrink-0 rounded-lg bg-green-600 hover:bg-green-700" onClick={handleRename} disabled={busy}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 shrink-0 rounded-lg"
                    onClick={() => setRenaming(null)}
                    disabled={busy}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <BookOpenCheck className="h-4 w-4 shrink-0 text-green-600" />
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left text-sm font-medium text-slate-700"
                    onClick={() => {
                      onSelect(s.id)
                      onOpenChange(false)
                    }}
                    title="Pilih mapel ini"
                  >
                    {s.name}
                    <span className="ml-2 text-[11px] text-slate-400">{s.tpCount} TP</span>
                    {s.category === 'mulok' && (
                      <Badge className="ml-1.5 rounded-md bg-amber-100 px-1.5 py-0 text-[10px] font-semibold text-amber-700">
                        Mulok
                      </Badge>
                    )}
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-green-100 hover:text-green-700"
                    onClick={() => {
                      setRenaming(s)
                      setRenameValue(s.name)
                      setRenameCategory(s.category === 'mulok' ? 'mulok' : 'wajib')
                    }}
                    title="Ganti nama / kelompok"
                    aria-label={`Ubah ${s.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-100 hover:text-red-600"
                    onClick={() => onRequestDelete(s, s.tpCount, 0)}
                    title="Hapus mapel"
                    aria-label={`Hapus ${s.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              placeholder="Nama mapel baru, mis. Seni Budaya"
              className="h-10 rounded-xl text-sm"
              maxLength={80}
            />
            <Button className="h-10 gap-1.5 rounded-xl bg-green-600 hover:bg-green-700" onClick={handleAdd} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Tambah
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-muted-foreground">Kelompok:</span>
            <Select
              value={newCategory}
              onValueChange={(v: string) => setNewCategory(v === 'mulok' ? 'mulok' : 'wajib')}
            >
              <SelectTrigger className="h-8 w-[210px] rounded-lg text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="wajib">Mata Pelajaran Wajib</SelectItem>
                <SelectItem value="mulok">Muatan Lokal</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Dialog tambah / edit TP */
function TpDialog({
  state,
  subjectName,
  nextOrder,
  onClose,
  onSave,
  saving,
}: {
  state: { mode: 'add' | 'edit'; tp?: TpItem } | null
  subjectName: string
  nextOrder: number
  onClose: () => void
  onSave: (title: string, tpId?: number) => void
  saving: boolean
}) {
  const [title, setTitle] = useState(() => (state?.mode === 'edit' ? state.tp?.title ?? '' : ''))
  const isEdit = state?.mode === 'edit'
  const order = isEdit ? (state?.tp?.order ?? 0) + 1 : nextOrder

  return (
    <Dialog open={!!state} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="rounded-lg bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">TP {order}</span>
            {isEdit ? 'Edit Tujuan Pembelajaran' : 'Tambah Tujuan Pembelajaran'}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Untuk mapel ${subjectName}. Perubahan deskripsi tidak memengaruhi nilai yang sudah tersimpan.`
              : `Untuk mapel ${subjectName}. Setelah disimpan, kolom "TP ${order}" otomatis muncul di daftar nilai.`}
          </DialogDescription>
        </DialogHeader>
        <div>
          <label htmlFor="tp-title" className="mb-1.5 block text-xs font-semibold text-slate-600">
            Deskripsi TP
          </label>
          <Textarea
            id="tp-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="mis. Menyelesaikan masalah sehari-hari yang melibatkan pecahan"
            className="min-h-[88px] rounded-xl text-sm"
            maxLength={200}
            autoFocus
          />
          <p className="mt-1.5 text-right text-[11px] text-muted-foreground">{title.length}/200</p>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" className="rounded-xl" onClick={onClose}>
            Batal
          </Button>
          <Button
            className="gap-1.5 rounded-xl bg-green-600 text-white hover:bg-green-700"
            onClick={() => {
              const t = title.trim()
              if (!t) {
                toast.info('Tulis deskripsi TP-nya dulu')
                return
              }
              onSave(t, isEdit ? state?.tp?.id : undefined)
            }}
            disabled={saving}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {isEdit ? 'Simpan Perubahan' : 'Tambah TP'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
