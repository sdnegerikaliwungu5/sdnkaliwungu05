'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarCog, CalendarDays, History, Plus, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { apiGet, apiPut } from '@/lib/api'
import { buildContext } from '@/lib/jadwal/engine'
import { emptyDoc, type ScheduleDoc } from '@/lib/jadwal/types'
import { BoardStep } from '@/components/schedule/board-step'
import { SetupDialog } from '@/components/schedule/setup-dialog'
import { ExportButtons, VersionsPanel, type Version } from '@/components/schedule/save-step'
import { inputClass, type Info } from '@/components/schedule/shared'
import { PageHeader } from '@/components/shared/page-header'

interface Payload extends Info {
  year: string
  semester: string
  canEdit: boolean
  periods: { academicYear: string; semester: string }[]
  draft: { doc: ScheduleDoc; rev: number } | null
  versions: Version[]
}

/** jadwal baru: satu istirahat setelah JP ke-3, paling luwes untuk blok 2–3 JP */
function newDoc(): ScheduleDoc {
  const doc = emptyDoc()
  doc.data.settings.base.breaks = [{ afterJp: 3, minutes: 15 }]
  return doc
}

export function ScheduleWorkspace() {
  const [period, setPeriod] = useState<{ year: string; semester: string } | null>(null)
  const query = useQuery({
    queryKey: ['jadwal', period],
    queryFn: () => apiGet<Payload>(`/jadwal${period ? `?year=${encodeURIComponent(period.year)}&semester=${period.semester}` : ''}`),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    gcTime: 0,
  })
  if (query.error) return <p className="text-sm text-rose-700">{query.error.message}</p>
  if (!query.data) return <p className="text-sm text-muted-foreground">Memuat jadwal…</p>
  const data = query.data
  const periods = [...data.periods]
  if (!periods.some((p) => p.academicYear === data.year && p.semester === data.semester)) {
    periods.push({ academicYear: data.year, semester: data.semester })
  }
  return (
    <Editor
      // ganti periode = editor baru
      key={`${data.year}|${data.semester}`}
      data={data}
      periods={periods}
      onPeriod={setPeriod}
      refresh={query.refetch}
    />
  )
}

function Editor({ data, periods, onPeriod, refresh }: {
  data: Payload
  periods: Payload['periods']
  onPeriod: (p: { year: string; semester: string }) => void
  refresh: () => Promise<unknown>
}) {
  const [doc, setDoc] = useState<ScheduleDoc>(() => data.draft?.doc ?? newDoc())
  const [setupStep, setSetupStep] = useState<number | null>(null)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved')
  const [error, setError] = useState('')
  const state = useRef({ doc, rev: data.draft?.rev ?? 0, dirty: false, saving: false, timer: 0 })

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

  const change = useCallback((fn: (d: ScheduleDoc) => void) => {
    if (!data.canEdit) return
    const s = state.current
    const next = structuredClone(s.doc)
    fn(next)
    s.doc = next
    s.dirty = true
    setDoc(next)
    setStatus('saving')
    window.clearTimeout(s.timer)
    s.timer = window.setTimeout(() => void flush(), 1200)
  }, [data.canEdit, flush])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (state.current.dirty || state.current.saving) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      void flush()
    }
  }, [flush])

  const ctx = useMemo(() => buildContext(doc.data, data.classes), [doc.data, data.classes])
  const props = { doc, info: data, ctx, change }
  const current = `${data.year}|${data.semester}`
  const others = periods.filter((p) => `${p.academicYear}|${p.semester}` !== current)
  const hasData = !!doc.data.loads.length || !!doc.data.groups.length
  const hasPlaced = doc.placed.length > 0
  const started = hasData || hasPlaced

  async function copyFrom(value: string) {
    const [year, semester] = value.split('|')
    const from = await apiGet<Payload>(`/jadwal?year=${encodeURIComponent(year)}&semester=${semester}`)
    if (!from.draft) return
    change((d) => void (d.data = from.draft!.doc.data))
  }

  const onSubjectsChanged = () => void refresh()

  return (
    <div className="space-y-4">
      <PageHeader moduleKey="schedule" subtitle={`Jadwal yang sudah jadi. ${data.canEdit ? 'Ubah data jadwal lewat pop-up penyusun.' : 'Perubahan jadwal disusun oleh admin sekolah.'}`}>
        {data.canEdit && (
          <Button className="h-9 gap-1.5 rounded-xl bg-teal-600 text-white hover:bg-teal-700" onClick={() => setSetupStep(started ? 1 : 0)}>
            <CalendarCog className="size-4" />
            {started ? 'Ubah Jadwal' : 'Susun Jadwal'}
          </Button>
        )}
        {data.canEdit && started && (
          <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-xl" onClick={() => setVersionsOpen(true)}>
            <History className="size-4" /> Versi Jadwal
          </Button>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <select className={inputClass} value={current} aria-label="Tahun ajaran dan semester"
          onChange={(e) => {
            const [year, semester] = e.target.value.split('|')
            void flush().then(() => onPeriod({ year, semester }))
          }}>
          {periods.map((p) => (
            <option key={`${p.academicYear}|${p.semester}`} value={`${p.academicYear}|${p.semester}`}>{p.academicYear} · Semester {p.semester}</option>
          ))}
        </select>
        {data.canEdit ? (
          <span className={`text-xs ${status === 'error' ? 'text-rose-700' : 'text-muted-foreground'}`}>
            {status === 'saved' ? 'Tersimpan' : status === 'saving' ? 'Menyimpan…' : error}
          </span>
        ) : <span className="text-xs text-muted-foreground">Hanya lihat. Perubahan jadwal oleh admin.</span>}
        {status === 'error' && (
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void flush()}>Coba simpan lagi</Button>
        )}
        {data.canEdit && !started && others.length > 0 && (
          <select className={inputClass} value="" onChange={(e) => e.target.value && void copyFrom(e.target.value)} aria-label="Salin data">
            <option value="">Salin data dari periode lain…</option>
            {others.map((p) => <option key={`${p.academicYear}|${p.semester}`} value={`${p.academicYear}|${p.semester}`}>{p.academicYear} · Semester {p.semester}</option>)}
          </select>
        )}
        {hasPlaced && (
          <div className="ml-auto">
            <ExportButtons {...props} year={data.year} semester={data.semester} />
          </div>
        )}
      </div>

      {!started ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-700 shadow-sm">
            <CalendarDays className="size-7" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Jadwal TA {data.year} · Semester {data.semester} belum disusun</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              Isi dulu datanya lewat pop-up: waktu sekolah, mata pelajaran &amp; JP per minggu, guru, dan ruangan. Setelah itu jadwal bisa dibuat otomatis.
            </p>
          </div>
          {data.canEdit ? (
            <Button size="lg" className="gap-2 rounded-xl bg-teal-600 text-white shadow-lg shadow-teal-600/25 hover:bg-teal-700" onClick={() => setSetupStep(0)}>
              <Plus className="size-5" /> Mulai Susun Jadwal
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">Menunggu admin sekolah menyusun jadwal.</p>
          )}
        </div>
      ) : (
        <>
          {data.canEdit && hasData && !hasPlaced && (
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 shadow-sm">
                <Wand2 className="size-5" />
              </span>
              <p className="flex-1 text-sm text-amber-900">
                Data jadwal sudah terisi, tetapi susunan jam pelajarannya belum dibuat.
              </p>
              <Button size="sm" className="rounded-xl bg-amber-600 hover:bg-amber-700" onClick={() => setSetupStep(2)}>
                Buat Jadwal Sekarang
              </Button>
            </div>
          )}
          <BoardStep {...props} editable={data.canEdit} />
        </>
      )}

      {/* pop-up penyusun jadwal */}
      <SetupDialog
        open={setupStep !== null}
        step={setupStep ?? 0}
        onStep={(i) => setSetupStep(Math.max(0, Math.min(2, i)))}
        onClose={() => {
          void flush()
          setSetupStep(null)
        }}
        {...props}
        year={data.year}
        semester={data.semester}
        onSubjectsChanged={onSubjectsChanged}
      />

      {/* versi jadwal */}
      <Dialog open={versionsOpen} onOpenChange={setVersionsOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Versi Jadwal — TA {data.year} · Semester {data.semester}</DialogTitle>
            <DialogDescription className="text-xs">Salinan jadwal untuk berjaga-jaga sebelum revisi besar.</DialogDescription>
          </DialogHeader>
          <VersionsPanel
            {...props}
            year={data.year}
            semester={data.semester}
            versions={data.versions}
            refresh={refresh}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
