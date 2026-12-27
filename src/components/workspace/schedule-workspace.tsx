'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive as ArchiveIcon, ArrowLeft, ArrowRight, FileDown, FileSpreadsheet, Loader2, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { PageHeader } from '@/components/shared/page-header'
import { ArchiveDialog } from '@/components/schedule/archive-dialog'
import { Board } from '@/components/schedule/board'
import { exportExcel, exportPdf } from '@/components/schedule/export'
import { nameMaps, type Payload } from '@/components/schedule/shared'
import { StepOptions } from '@/components/schedule/step-options'
import { StepSubjects } from '@/components/schedule/step-subjects'
import { StepTeachers } from '@/components/schedule/step-teachers'
import { StepTime } from '@/components/schedule/step-time'
import { apiGet, apiPut } from '@/lib/api'
import { applyArchive, type Archive } from '@/lib/jadwal/archive'
import { buildLessons, signature, type Config, type Doc, type Placed } from '@/lib/jadwal/model'
import type { SolveInput, SolveResult } from '@/lib/jadwal/solve'
import { cn } from '@/lib/utils'

const STEPS = ['Mata Pelajaran', 'Waktu & JP', 'Guru', 'Pengaturan Lain', 'Jadwal']

/** Catatan penyusunan jadwal: notifikasi pojok kanan bawah yang hilang sendiri. */
function notify(kind: 'problem' | 'note', list: string[]) {
  const show = kind === 'problem' ? toast.error : toast.warning
  show(kind === 'problem' ? 'Jadwal belum bisa dibuat' : 'Catatan', {
    position: 'bottom-right',
    duration: kind === 'problem' ? 8000 : 6000,
    description: (
      <ul className="list-disc pl-4">
        {list.slice(0, 5).map((m) => <li key={m}>{m}</li>)}
        {list.length > 5 && <li>dan {list.length - 5} catatan lain</li>}
      </ul>
    ),
  })
}

export function ScheduleWorkspace() {
  const query = useQuery({
    queryKey: ['jadwal'],
    queryFn: () => apiGet<Payload>('/jadwal'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    gcTime: 0,
  })
  const client = useQueryClient()
  // perubahan mapel juga harus terbaca di modul lain (Nilai)
  const reload = useCallback(() => client.invalidateQueries(), [client])
  if (!query.data) {
    return <p className={cn('text-sm', query.error ? 'text-rose-700' : 'text-muted-foreground')}>{query.error?.message ?? 'Memuat jadwal…'}</p>
  }
  return <Editor key={`${query.data.year}|${query.data.semester}`} data={query.data} reload={reload} />
}

function Editor({ data, reload }: { data: Payload; reload: () => Promise<unknown> }) {
  const [doc, setDoc] = useState<Doc>(() => ({ config: data.config, placed: data.placed, sig: data.sig }))
  const [step, setStep] = useState(data.placed.length ? 4 : 0)
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved')
  const [error, setError] = useState('')
  const [building, setBuilding] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const worker = useRef<Worker | null>(null)
  const state = useRef({ doc, rev: data.rev, dirty: false, saving: false, timer: 0 })

  // simpan berurutan: satu permintaan berjalan, perubahan baru menyusul
  const flush = useCallback(async () => {
    const s = state.current
    window.clearTimeout(s.timer)
    if (s.saving || !s.dirty) return
    s.saving = true
    try {
      while (s.dirty) {
        s.dirty = false
        const res = await apiPut<{ rev: number }>('/jadwal', { year: data.year, semester: data.semester, rev: s.rev, doc: s.doc })
        s.rev = res.rev
      }
      setStatus('saved')
    } catch (e) {
      s.dirty = true
      setStatus('error')
      setError(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      s.saving = false
    }
  }, [data.year, data.semester])

  const update = useCallback((fn: (d: Doc) => void) => {
    const s = state.current
    const next = structuredClone(s.doc)
    fn(next)
    s.doc = next
    s.dirty = true
    setDoc(next)
    setStatus('saving')
    window.clearTimeout(s.timer)
    s.timer = window.setTimeout(() => void flush(), 1200)
  }, [flush])
  const change = useCallback((fn: (c: Config) => void) => update((d) => fn(d.config)), [update])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (state.current.dirty || state.current.saving) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      worker.current?.terminate()
      void flush()
    }
  }, [flush])

  const { config, placed } = doc
  const lessons = useMemo(() => buildLessons(config, data.classes, data.classSubjects), [config, data.classes, data.classSubjects])
  const stale = placed.length > 0 && doc.sig !== signature(config, lessons)
  const board = { data, config, lessons, placed }
  const go = (i: number) => {
    setStep(i)
    window.scrollTo({ top: 0 })
  }

  function build() {
    setConfirm(false)
    if (!lessons.length) return notify('problem', ['Isi dulu mata pelajaran dan jumlah JP-nya (langkah 1 dan 2).'])
    setBuilding(true)
    worker.current?.terminate()
    const job = new Worker(new URL('../../lib/jadwal/solve.worker.ts', import.meta.url))
    worker.current = job
    const fail = () => {
      setBuilding(false)
      job.terminate()
      notify('problem', ['Penyusun jadwal gagal berjalan. Muat ulang halaman lalu coba lagi.'])
    }
    job.onerror = fail
    job.onmessage = (e: MessageEvent<SolveResult>) => {
      setBuilding(false)
      job.terminate()
      const result = e.data
      if ('problems' in result) return notify('problem', result.problems)
      update((d) => {
        d.placed = result.placed
        d.sig = signature(config, lessons)
      })
      setStep(4)
      toast.success('Jadwal berhasil dibuat', { position: 'bottom-right' })
      if (result.notes.length) notify('note', result.notes)
    }
    const names = nameMaps(data)
    job.postMessage({ config, classes: data.classes, lessons, subjectNames: names.subjects, teacherNames: names.teachers, seed: Date.now() % 100000 } satisfies SolveInput)
  }
  const askBuild = () => (placed.length ? setConfirm(true) : build())
  const buildButton = (label: string) => (
    <Button onClick={askBuild} disabled={building} className="h-10 gap-2 rounded-xl bg-teal-600 text-white hover:bg-teal-700">
      {building ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
      {building ? 'Menyusun…' : label}
    </Button>
  )
  function applySaved(archive: Archive) {
    const { doc: next, missing } = applyArchive(archive, data)
    update((d) => Object.assign(d, next))
    setArchiveOpen(false)
    go(next.placed.length ? 4 : 0)
    if (missing.length) notify('note', missing.map((m) => `${m} tidak ada di data sekarang, jadi dilewati.`))
    toast.success('Arsip dipakai', { position: 'bottom-right' })
  }
  const onMove = (next: Placed[]) => update((d) => void (d.placed = next))
  const props = { data, config, change }

  return (
    <div className="space-y-4">
      <PageHeader moduleKey="schedule" subtitle={`Tahun ajaran ${data.year} · Semester ${data.semester}`}>
        <span role="status" className={cn('text-xs', status === 'error' ? 'text-rose-700' : 'text-muted-foreground')}>
          {status === 'saved' ? '' : status === 'saving' ? 'Menyimpan…' : error}
        </span>
        {status === 'error' && <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void flush()}>Coba simpan lagi</Button>}
        <Button variant="outline" className="h-10 rounded-xl" onClick={() => setArchiveOpen(true)}>
          <ArchiveIcon className="size-4" /> Arsip Jadwal Pelajaran
        </Button>
      </PageHeader>

      <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Langkah penyusunan jadwal">
        {STEPS.map((label, i) => (
          <button key={label} type="button" onClick={() => go(i)} aria-current={step === i ? 'step' : undefined}
            className={cn('flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition',
              step === i ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400')}>
            <span className={cn('flex size-5 items-center justify-center rounded-full text-[11px]', step === i ? 'bg-white/25' : 'bg-slate-100')}>{i + 1}</span>
            {label}
          </button>
        ))}
      </nav>

      {step === 0 && <StepSubjects data={data} reload={reload} />}
      {step === 1 && <StepTime {...props} />}
      {step === 2 && <StepTeachers {...props} />}
      {step === 3 && <StepOptions {...props} />}
      {step === 4 && (placed.length ? (
        <div className="space-y-3">
          {stale && (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Data berubah sejak jadwal ini dibuat. Tekan <b>Buat ulang</b> agar jadwal mengikuti data terbaru.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {buildButton('Buat ulang')}
            <Button variant="outline" className="h-10 rounded-xl" onClick={() => exportExcel(board)}><FileSpreadsheet className="size-4" /> Excel</Button>
            <Button variant="outline" className="h-10 rounded-xl" onClick={() => void exportPdf(board)}><FileDown className="size-4" /> PDF</Button>
          </div>
          <Board {...board} onChange={onMove} />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 px-6 py-12 text-center">
          <h2 className="text-base font-bold">Jadwal belum dibuat</h2>
          <p className="max-w-md text-sm text-muted-foreground">Pastikan mata pelajaran dan jumlah JP sudah diisi, lalu tekan tombol di bawah.</p>
          {buildButton('Buat Jadwal')}
        </div>
      ))}

      {step < 4 && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" className={cn('h-10 rounded-xl', step === 0 && 'invisible')} onClick={() => go(step - 1)}><ArrowLeft className="size-4" /> Kembali</Button>
          {step === 3 ? buildButton('Buat Jadwal') : (
            <Button className="h-10 rounded-xl bg-teal-600 text-white hover:bg-teal-700" onClick={() => go(step + 1)}>Lanjut <ArrowRight className="size-4" /></Button>
          )}
        </div>
      )}

      <ArchiveDialog open={archiveOpen} onOpenChange={setArchiveOpen} data={data} doc={doc} onUse={applySaved} />
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Buat ulang jadwal?" desc="Susunan sekarang, termasuk yang sudah digeser manual, akan diganti." confirmLabel="Buat ulang" onConfirm={build} />
    </div>
  )
}
