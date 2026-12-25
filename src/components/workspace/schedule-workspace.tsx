'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { apiGet, apiPut } from '@/lib/api'
import { buildContext } from '@/lib/jadwal/engine'
import { emptyDoc, type ScheduleDoc } from '@/lib/jadwal/types'
import { BoardStep } from '@/components/schedule/board-step'
import { DataStep } from '@/components/schedule/data-step'
import { CheckStep, GenerateStep } from '@/components/schedule/generate-step'
import { SaveStep, type Version } from '@/components/schedule/save-step'
import { SettingsStep } from '@/components/schedule/settings-step'
import { inputClass, type Info } from '@/components/schedule/shared'

interface Payload extends Info {
  year: string
  semester: string
  canEdit: boolean
  periods: { academicYear: string; semester: string }[]
  draft: { doc: ScheduleDoc; rev: number } | null
  versions: Version[]
}

const STEPS = ['Pengaturan', 'Data', 'Cek', 'Buat', 'Edit', 'Simpan']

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
  const [doc, setDoc] = useState<ScheduleDoc>(() => data.draft?.doc ?? emptyDoc())
  const [step, setStep] = useState(data.canEdit ? 0 : 4)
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
  const empty = !doc.data.loads.length && !doc.data.groups.length

  async function copyFrom(value: string) {
    const [year, semester] = value.split('|')
    const from = await apiGet<Payload>(`/jadwal?year=${encodeURIComponent(year)}&semester=${semester}`)
    if (!from.draft) return
    change((d) => void (d.data = from.draft!.doc.data))
  }

  return (
    <div className="space-y-4">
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
        {data.canEdit && empty && others.length > 0 && (
          <select className={inputClass} value="" onChange={(e) => e.target.value && void copyFrom(e.target.value)} aria-label="Salin data">
            <option value="">Salin data dari periode lain…</option>
            {others.map((p) => <option key={`${p.academicYear}|${p.semester}`} value={`${p.academicYear}|${p.semester}`}>{p.academicYear} · Semester {p.semester}</option>)}
          </select>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {STEPS.map((label, i) => (data.canEdit || i >= 4) && (
          <Button key={label} size="sm" variant={step === i ? 'default' : 'outline'} className="shrink-0 rounded-full" onClick={() => setStep(i)}>
            {i + 1}. {i === 4 && !data.canEdit ? 'Lihat' : label}
          </Button>
        ))}
      </div>

      {step === 0 && <SettingsStep {...props} />}
      {step === 1 && <DataStep {...props} />}
      {step === 2 && <CheckStep {...props} />}
      {step === 3 && <GenerateStep {...props} onEdit={() => setStep(4)} />}
      {step === 4 && <BoardStep {...props} editable={data.canEdit} />}
      {step === 5 && (
        <SaveStep {...props} year={data.year} semester={data.semester} versions={data.versions} refresh={refresh} editable={data.canEdit} />
      )}
    </div>
  )
}
