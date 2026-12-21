'use client'

import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Upload,
  FileSpreadsheet,
  Users,
  BookOpen,
  Loader2,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Download,
  X,
  AlertTriangle,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost } from '@/lib/api'
import { EmptyState } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { BukuStudent } from '@/components/buku-induk/types'
import {
  buildStudentsTemplate,
  buildGradesTemplate,
  parseStudentImport,
  parseGradesImport,
  downloadWorkbook,
  displayCell,
  type ParsedStudentImport,
  type ParsedGradesImport,
} from '@/lib/excel-io'

interface SubjectItem {
  id: number
  name: string
  academicYear: string
  order: number
}

interface StudentRowResult {
  row: number
  nis: string
  status: 'ok' | 'error' | 'skipped'
  action?: 'created' | 'updated'
  message?: string
}

interface StudentsImportResponse {
  results: StudentRowResult[]
  total: number
  created: number
  updated: number
  skipped: number
  failed: number
}

interface GradeRowResult {
  row: number
  nis: string
  status: 'ok' | 'error'
  message: string
  saved?: number
}

interface GradesImportResponse {
  results: GradeRowResult[]
  total: number
  successRows: number
  failed: number
  scoresSaved: number
  attendanceSaved: number
}

type Phase = 'idle' | 'parsing' | 'preview' | 'importing' | 'done'

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
}
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

export function ImportView() {
  const [mode, setMode] = useState<'siswa' | 'nilai'>('siswa')

  return (
    <div>
      <div className="mb-4">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
          <Upload className="h-5 w-5 text-brand-600" /> Import Excel
        </h2>
        <p className="text-xs text-muted-foreground">
          Import terpisah untuk data siswa dan data nilai — selalu lewat pratinjau sebelum disimpan.
        </p>
      </div>

      {/* Pemilih jenis import */}
      <div className="mb-5 inline-flex rounded-xl bg-muted/70 p-1" role="group" aria-label="Jenis import">
        <button
          onClick={() => setMode('siswa')}
          className={cn(
            'flex h-9 items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-all',
            mode === 'siswa' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25' : 'text-slate-500 hover:text-slate-800'
          )}
        >
          <Users className="h-4 w-4" /> Data Siswa
        </button>
        <button
          onClick={() => setMode('nilai')}
          className={cn(
            'flex h-9 items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-all',
            mode === 'nilai' ? 'bg-green-600 text-white shadow-md shadow-green-600/25' : 'text-slate-500 hover:text-slate-800'
          )}
        >
          <BookOpen className="h-4 w-4" /> Data Nilai
        </button>
      </div>

      {mode === 'siswa' ? <StudentsImport /> : <GradesImport />}
    </div>
  )
}

/* ================= IMPORT SISWA ================= */

function StudentsImport() {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState<ParsedStudentImport | null>(null)
  const [result, setResult] = useState<StudentsImportResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const studentsAllQ = useQuery({
    queryKey: ['students-all'],
    queryFn: () => apiGet<{ data: BukuStudent[] }>('/students?all=1'),
  })

  async function downloadTemplate() {
    if (!studentsAllQ.data?.data?.length) {
      toast.error('Belum ada data siswa untuk dijadikan template')
      return
    }
    const wb = buildStudentsTemplate(studentsAllQ.data.data)
    downloadWorkbook(wb, 'template-import-siswa.xlsx')
    toast.success('Template diunduh', {
      description: `Berisi ${studentsAllQ.data.data.length} data siswa terkini — edit lalu impor ulang.`,
    })
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setResult(null)
    setFileName(file.name)
    setPhase('parsing')
    try {
      const p = await parseStudentImport(file)
      if (!p.rows.length) throw new Error('Tidak ada baris data yang terbaca di file')
      setParsed(p)
      setPhase('preview')
      toast.info(`${p.rows.length} baris terbaca`, { description: 'Periksa pratinjau sebelum mengimpor.' })
    } catch (err) {
      setPhase('idle')
      setParsed(null)
      setError(err instanceof Error ? err.message : 'File tidak dapat dibaca')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function doImport() {
    if (!parsed) return
    setPhase('importing')
    try {
      const res = await apiPost<StudentsImportResponse>('/import/students', { rows: parsed.rows })
      setResult(res)
      setPhase('done')
      const okRows = res.created + res.updated
      if (res.failed > 0) {
        toast.warning(`Import selesai — ${okRows} baris sukses, ${res.failed} gagal`, {
          description: 'Periksa alasan kegagalan per baris di bawah.',
        })
      } else {
        toast.success(`Import selesai`, {
          description: `${res.created} siswa baru · ${res.updated} diperbarui · ${res.skipped} tanpa perubahan.`,
        })
      }
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students-all'] })
      queryClient.invalidateQueries({ queryKey: ['student-years'] })
      queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['classes'] })
    } catch (err) {
      setPhase('preview')
      toast.error(err instanceof Error ? err.message : 'Import gagal')
    }
  }

  function reset() {
    setPhase('idle')
    setParsed(null)
    setResult(null)
    setError(null)
    setFileName('')
  }

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-800">1. Unduh Template (opsional)</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Template berisi data siswa terkini — cukup ubah kolom yang perlu, lalu impor ulang.
              Kolom kosong tidak mengubah data lama.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={downloadTemplate}
            disabled={studentsAllQ.isLoading}
            className="h-9 shrink-0 gap-1.5 rounded-xl border-border bg-card"
          >
            {studentsAllQ.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Unduh Template
          </Button>
        </div>
      </motion.div>

      <motion.div variants={item} className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/40 p-5 text-center">
        <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={onFile} className="hidden" aria-label="Pilih file Excel data siswa" />
        <FileSpreadsheet className="mx-auto h-10 w-10 text-brand-500" />
        <p className="mt-2 text-sm font-semibold text-slate-800">2. Pilih File Excel Data Siswa</p>
        <p className="text-xs text-muted-foreground">format .xlsx / .xls — maksimal 2.000 baris</p>
        <Button
          onClick={() => fileRef.current?.click()}
          disabled={phase === 'parsing' || phase === 'importing'}
          className="mt-3 h-10 gap-1.5 rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
        >
          {phase === 'parsing' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {phase === 'parsing' ? 'Membaca file…' : 'Pilih File'}
        </Button>
        {fileName && <p className="mt-2 font-mono text-[11px] text-slate-500">{fileName}</p>}
      </motion.div>

      {error && (
        <motion.div variants={item} className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-rose-800">File tidak dapat diproses</p>
            <p className="mt-0.5 break-words text-xs text-rose-700/90">{error}</p>
          </div>
          <button onClick={reset} className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-600" aria-label="Tutup pesan">
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}

      {/* Pratinjau */}
      {phase === 'preview' && parsed && (
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <ListChecks className="h-4 w-4 text-brand-600" /> 3. Pratinjau Data
              </h3>
              <p className="text-xs text-muted-foreground">
                {parsed.rows.length} baris akan diproses — siswa dicocokkan lewat NIS (kolom kosong = tidak diubah).
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={reset} className="h-8 gap-1 rounded-lg text-slate-500">
              <X className="h-3.5 w-3.5" /> Batal pilih lain
            </Button>
          </div>
          <div className="max-h-80 overflow-auto rounded-xl border border-border/70">
            <table className="w-full min-w-max text-xs">
              <thead className="sticky top-0 bg-muted/80 backdrop-blur">
                <tr className="text-left">
                  <th className="px-3 py-2 font-semibold text-slate-600">#</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">NIS</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Nama</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">JK</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Kelas</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Tgl Lahir</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {parsed.rows.slice(0, 100).map((r, i) => (
                  <tr key={i} className="text-slate-700">
                    <td className="px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-1.5 font-mono">{String(r.nis ?? '')}</td>
                    <td className="max-w-[160px] truncate px-3 py-1.5">{String(r.name ?? '')}</td>
                    <td className="px-3 py-1.5">{String(r.gender ?? '')}</td>
                    <td className="px-3 py-1.5">{String(r.classroom ?? '')}</td>
                    <td className="px-3 py-1.5">{displayCell(r.birthDate)}</td>
                    <td className="px-3 py-1.5">{String(r.status ?? '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsed.rows.length > 100 && (
            <p className="mt-2 text-[11px] text-muted-foreground">… menampilkan 100 baris pertama dari {parsed.rows.length}.</p>
          )}

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={reset} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={doImport} className="h-10 gap-1.5 rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700">
              <Upload className="h-4 w-4" /> Import Data ({parsed.rows.length})
            </Button>
          </div>
        </motion.div>
      )}

      {/* Proses import */}
      {phase === 'importing' && (
        <motion.div variants={item} className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
          <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
          <div>
            <p className="text-sm font-semibold text-brand-800">Sedang mengimpor data siswa…</p>
            <p className="text-xs text-brand-700/80">Memproses baris dan menyimpan ke Buku Induk.</p>
          </div>
        </motion.div>
      )}

      {/* Hasil */}
      {phase === 'done' && result && (
        <motion.div variants={item} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <ResultChip label="Siswa Baru" value={result.created} tone="emerald" icon={Plus} />
            <ResultChip label="Diperbarui" value={result.updated} tone="blue" icon={Pencil} />
            <ResultChip label="Tanpa Perubahan" value={result.skipped} tone="slate" icon={MinusCircle} />
            <ResultChip label="Gagal" value={result.failed} tone="rose" icon={XCircle} />
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Log Proses per Baris</h3>
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {result.results.map((r) => (
                <div
                  key={r.row}
                  className={cn(
                    'flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs',
                    r.status === 'ok'
                      ? 'border-emerald-200/70 bg-emerald-50/50'
                      : r.status === 'skipped'
                        ? 'border-border/60 bg-muted/40'
                        : 'border-rose-200/70 bg-rose-50/50'
                  )}
                >
                  <span className="w-8 shrink-0 pt-0.5 text-right font-mono text-[11px] text-muted-foreground">{r.row}</span>
                  {r.status === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : r.status === 'skipped' ? (
                    <MinusCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[11px] text-slate-500">{r.nis}</p>
                    <p className={cn('mt-0.5 break-words', r.status === 'error' ? 'text-rose-700' : 'text-slate-700')}>
                      {r.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={reset} variant="outline" className="h-9 rounded-xl">
                Import Lagi
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}

/* ================= IMPORT NILAI ================= */

function GradesImport() {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState<ParsedGradesImport | null>(null)
  const [result, setResult] = useState<GradesImportResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  // kolom mapel bisa diedit sebelum unduh template (awal: mapel TA berjalan)
  const subjectsQ = useQuery({ queryKey: ['subjects'], queryFn: () => apiGet<SubjectItem[]>('/subjects') })
  const [subjectColsText, setSubjectColsText] = useState<string | null>(null)

  const subjectCols = useMemo(() => {
    if (subjectColsText !== null) {
      return subjectColsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    }
    return (subjectsQ.data ?? []).map((s) => s.name)
  }, [subjectColsText, subjectsQ.data])

  // data siswa aktif untuk pramuat template
  const studentsAllQ = useQuery({
    queryKey: ['students-all'],
    queryFn: () => apiGet<{ data: BukuStudent[] }>('/students?all=1&status=Aktif'),
  })

  const schoolQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<{ academicYear: string; semester: string }>('/settings'),
  })

  async function downloadTemplate() {
    if (!subjectCols.length) {
      toast.error('Tambahkan minimal satu kolom mata pelajaran')
      return
    }
    const prefill = (studentsAllQ.data?.data ?? []).map((s) => ({
      nis: s.nis,
      name: s.name,
      classLevel: s.classroom?.level ?? 1,
      semester: Number(schoolQ.data?.semester ?? '1'),
      academicYear: schoolQ.data?.academicYear ?? '2025/2026',
    }))
    const wb = buildGradesTemplate(subjectCols, prefill)
    downloadWorkbook(wb, 'template-import-nilai.xlsx')
    toast.success('Template nilai diunduh', {
      description: `${subjectCols.length} kolom mapel · ${prefill.length} siswa aktif tercantum.`,
    })
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setResult(null)
    setFileName(file.name)
    setPhase('parsing')
    try {
      const p = await parseGradesImport(file)
      if (!p.rows.length) throw new Error('Tidak ada baris data yang terbaca di file')
      setParsed(p)
      setPhase('preview')
      toast.info(`${p.rows.length} baris terbaca`, { description: 'Periksa pratinjau sebelum mengimpor.' })
    } catch (err) {
      setPhase('idle')
      setParsed(null)
      setError(err instanceof Error ? err.message : 'File tidak dapat dibaca')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function doImport() {
    if (!parsed) return
    setPhase('importing')
    try {
      const res = await apiPost<GradesImportResponse>('/import/grades', { rows: parsed.rows })
      setResult(res)
      setPhase('done')
      if (res.failed > 0) {
        toast.warning(`Import selesai — ${res.successRows} baris sukses, ${res.failed} gagal`, {
          description: 'Periksa alasan kegagalan per baris di bawah.',
        })
      } else {
        toast.success('Import nilai selesai', {
          description: `${res.scoresSaved} nilai · ${res.attendanceSaved} rekap kehadiran tersimpan.`,
        })
      }
      queryClient.invalidateQueries({ queryKey: ['student-detail'] })
      queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
      queryClient.invalidateQueries({ queryKey: ['subjects'] })
    } catch (err) {
      setPhase('preview')
      toast.error(err instanceof Error ? err.message : 'Import gagal')
    }
  }

  function reset() {
    setPhase('idle')
    setParsed(null)
    setResult(null)
    setError(null)
    setFileName('')
  }

  const filledScores = (r: ParsedGradesImport['rows'][number]) =>
    Object.entries(r.scores).filter(([, v]) => v !== null && String(v).trim() !== '')

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-800">1. Kolom Mata Pelajaran</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          Nilai awal diambil dari mapel TA berjalan — boleh diedit: satu mapel per baris (mapel khusus diperbolehkan,
          akan dibuat otomatis saat import).
        </p>
        <Textarea
          value={subjectCols.join('\n')}
          onChange={(e) => setSubjectColsText(e.target.value)}
          placeholder={'Matematika\nBahasa Indonesia\n…'}
          className="mt-3 min-h-[104px] rounded-xl bg-background font-mono text-xs"
          aria-label="Daftar kolom mata pelajaran template"
        />
        {subjectsQ.isLoading && <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> memuat mapel…</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {subjectCols.length} kolom mapel · contoh format baris: NIS · Nama · Kelas · Semester · TA · [mapel…] · Sakit · Izin · Tanpa Keterangan
          </p>
          <Button
            variant="outline"
            onClick={downloadTemplate}
            disabled={subjectsQ.isLoading || studentsAllQ.isLoading}
            className="h-9 shrink-0 gap-1.5 rounded-xl border-border bg-card"
          >
            {studentsAllQ.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Unduh Template Nilai
          </Button>
        </div>
      </motion.div>

      <motion.div variants={item} className="rounded-2xl border border-dashed border-green-300 bg-green-50/40 p-5 text-center">
        <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={onFile} className="hidden" aria-label="Pilih file Excel data nilai" />
        <FileSpreadsheet className="mx-auto h-10 w-10 text-green-600" />
        <p className="mt-2 text-sm font-semibold text-slate-800">2. Pilih File Excel Data Nilai</p>
        <p className="text-xs text-muted-foreground">siswa dicocokkan lewat NIS · nilai 0–100 · sel kosong tidak menghapus nilai lama</p>
        <Button
          onClick={() => fileRef.current?.click()}
          disabled={phase === 'parsing' || phase === 'importing'}
          className="mt-3 h-10 gap-1.5 rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/25 hover:bg-green-700"
        >
          {phase === 'parsing' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {phase === 'parsing' ? 'Membaca file…' : 'Pilih File'}
        </Button>
        {fileName && <p className="mt-2 font-mono text-[11px] text-slate-500">{fileName}</p>}
      </motion.div>

      {error && (
        <motion.div variants={item} className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-rose-800">File tidak dapat diproses</p>
            <p className="mt-0.5 break-words text-xs text-rose-700/90">{error}</p>
          </div>
          <button onClick={reset} className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-600" aria-label="Tutup pesan">
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}

      {/* Pratinjau */}
      {phase === 'preview' && parsed && (
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <ListChecks className="h-4 w-4 text-green-600" /> 3. Pratinjau Nilai
              </h3>
              <p className="text-xs text-muted-foreground">
                {parsed.rows.length} baris · {parsed.subjects.length} kolom mapel terdeteksi — nilai tersimpan per siswa + kelas + semester + TA.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={reset} className="h-8 gap-1 rounded-lg text-slate-500">
              <X className="h-3.5 w-3.5" /> Batal pilih lain
            </Button>
          </div>
          <div className="max-h-80 overflow-auto rounded-xl border border-border/70">
            <table className="w-full min-w-max text-xs">
              <thead className="sticky top-0 bg-muted/80 backdrop-blur">
                <tr className="text-left">
                  <th className="px-3 py-2 font-semibold text-slate-600">#</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">NIS</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Nama</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Kelas</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Smt</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">TA</th>
                  <th className="px-3 py-2 font-semibold text-slate-600">Mapel terisi</th>
                  <th className="bg-amber-100/60 px-3 py-2 font-semibold text-amber-800">S/I/A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {parsed.rows.slice(0, 100).map((r, i) => {
                  const fs = filledScores(r)
                  return (
                    <tr key={i} className="text-slate-700">
                      <td className="px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                      <td className="px-3 py-1.5 font-mono">{String(r.nis ?? '')}</td>
                      <td className="max-w-[150px] truncate px-3 py-1.5">{String(r.name ?? '')}</td>
                      <td className="px-3 py-1.5">{String(r.classLevel ?? '')}</td>
                      <td className="px-3 py-1.5">{String(r.semester ?? '')}</td>
                      <td className="px-3 py-1.5">{String(r.academicYear ?? '')}</td>
                      <td className="max-w-[260px] truncate px-3 py-1.5">
                        {fs.length ? fs.map(([k]) => k).join(', ') : '—'}
                      </td>
                      <td className="bg-amber-50/60 px-3 py-1.5 font-mono">
                        {String(r.sick ?? '-')}/{String(r.permit ?? '-')}/{String(r.absent ?? '-')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {parsed.rows.length > 100 && (
            <p className="mt-2 text-[11px] text-muted-foreground">… menampilkan 100 baris pertama dari {parsed.rows.length}.</p>
          )}

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={reset} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button onClick={doImport} className="h-10 gap-1.5 rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/25 hover:bg-green-700">
              <Upload className="h-4 w-4" /> Import Data ({parsed.rows.length})
            </Button>
          </div>
        </motion.div>
      )}

      {phase === 'importing' && (
        <motion.div variants={item} className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50/60 p-5">
          <Loader2 className="h-5 w-5 animate-spin text-green-600" />
          <div>
            <p className="text-sm font-semibold text-green-800">Sedang mengimpor nilai…</p>
            <p className="text-xs text-green-700/80">Memvalidasi rentang nilai dan menyimpan per kombinasi siswa + kelas + semester + TA.</p>
          </div>
        </motion.div>
      )}

      {phase === 'done' && result && (
        <motion.div variants={item} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <ResultChip label="Baris Sukses" value={result.successRows} tone="emerald" icon={CheckCircle2} />
            <ResultChip label="Nilai Tersimpan" value={result.scoresSaved} tone="blue" icon={BookOpen} />
            <ResultChip label="Kehadiran Baru" value={result.attendanceSaved} tone="amber" icon={ListChecks} />
            <ResultChip label="Baris Gagal" value={result.failed} tone="rose" icon={XCircle} />
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Log Proses per Baris</h3>
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {result.results.map((r) => (
                <div
                  key={r.row}
                  className={cn(
                    'flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs',
                    r.status === 'ok' ? 'border-emerald-200/70 bg-emerald-50/50' : 'border-rose-200/70 bg-rose-50/50'
                  )}
                >
                  <span className="w-8 shrink-0 pt-0.5 text-right font-mono text-[11px] text-muted-foreground">{r.row}</span>
                  {r.status === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[11px] text-slate-500">{r.nis}</p>
                    <p className={cn('mt-0.5 break-words', r.status === 'error' ? 'text-rose-700' : 'text-slate-700')}>{r.message}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={reset} variant="outline" className="h-9 rounded-xl">
                Import Lagi
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {!parsed && !result && phase === 'idle' && !error && (
        <EmptyState
          icon={Trash2}
          title=""
          desc=""
          className="hidden"
        />
      )}
    </motion.div>
  )
}

function ResultChip({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string
  value: number
  tone: 'emerald' | 'blue' | 'slate' | 'rose' | 'amber'
  icon: React.ElementType
}) {
  const tones: Record<string, string> = {
    emerald: 'border-emerald-200/70 bg-emerald-50/60 text-emerald-700',
    blue: 'border-blue-200/70 bg-blue-50/60 text-blue-700',
    slate: 'border-border/70 bg-muted/50 text-slate-600',
    rose: 'border-rose-200/70 bg-rose-50/60 text-rose-700',
    amber: 'border-amber-200/70 bg-amber-50/60 text-amber-700',
  }
  return (
    <div className={cn('rounded-2xl border p-3.5', tones[tone])}>
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4" />
        <p className="text-2xl font-bold leading-none">{value}</p>
      </div>
      <p className="mt-1 text-[11px] font-medium opacity-80">{label}</p>
    </div>
  )
}
