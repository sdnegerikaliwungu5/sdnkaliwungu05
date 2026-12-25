'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Square, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { feasibility } from '@/lib/jadwal/engine'
import type { SolveInput, SolveResult } from '@/lib/jadwal/solver'
import { capacity } from '@/lib/jadwal/time'
import type { Preferences } from '@/lib/jadwal/types'
import { inputClass, Panel, type StepProps } from './shared'

export function CheckStep({ doc, info, ctx }: StepProps) {
  const issues = useMemo(() => feasibility(ctx, info.teachers, info.pupils), [ctx, info])
  return (
    <div className="space-y-4">
      <Panel title="Cek kelayakan">
        {issues.length ? (
          <ul className="space-y-1 text-sm">
            {issues.map((x) => (
              <li key={x} className="flex gap-2 text-rose-700"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{x}</li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="size-4" /> Kapasitas jam, guru, dan ruangan mencukupi. Lanjut ke Buat.
          </p>
        )}
      </Panel>
      <Panel title="Kapasitas per kelas">
        <div className="grid gap-2 sm:grid-cols-3">
          {info.classes.map((c) => {
            const cap = [...ctx.days.get(c.id)!.values()].reduce((a, d) => a + capacity(d.periods), 0)
            const used = ctx.list.filter((s) => s.classIds.includes(c.id)).reduce((a, s) => a + s.jp, 0)
            return (
              <div key={c.id} className={`rounded-xl border p-2 text-sm ${used > cap ? 'border-rose-300 bg-rose-50' : ''}`}>
                <b>{c.name}</b>: {used} dari {cap} JP
              </div>
            )
          })}
        </div>
        {!doc.data.loads.length && !doc.data.groups.length && <p className="text-sm text-muted-foreground">Isi dulu langkah Data.</p>}
      </Panel>
    </div>
  )
}

const PREFS: { key: keyof Preferences; label: string }[] = [
  { key: 'pjokPagi', label: 'PJOK di pagi hari' },
  { key: 'mtkBukanAkhir', label: 'Matematika tidak di jam terakhir' },
  { key: 'mapelTidakMenumpuk', label: 'Mapel yang sama tidak menumpuk sehari' },
  { key: 'jamKosongGuru', label: 'Jam kosong guru sesedikit mungkin' },
]

export function GenerateStep({ doc, info, ctx, change, onEdit }: StepProps & { onEdit: () => void }) {
  const [limit, setLimit] = useState(30)
  const [running, setRunning] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [result, setResult] = useState<SolveResult | null>(null)
  const [error, setError] = useState('')
  const worker = useRef<Worker | null>(null)
  const seed = useRef(1)
  const locked = doc.placed.filter((p) => p.locked)
  const issues = useMemo(() => feasibility(ctx, info.teachers, info.pupils).length, [ctx, info])

  const stop = () => {
    worker.current?.terminate()
    worker.current = null
    setRunning(false)
  }
  useEffect(() => () => worker.current?.terminate(), [])
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    // jaga-jaga bila solver tidak menjawab
    const guard = setTimeout(() => {
      stop()
      setError('Waktu habis tanpa hasil. Coba tambah batas waktu.')
    }, (limit + 15) * 1000)
    return () => {
      clearInterval(timer)
      clearTimeout(guard)
    }
  }, [running, limit])

  function run() {
    if (doc.placed.length > locked.length && !confirm('Jadwal yang tidak dikunci akan disusun ulang. Lanjutkan?')) return
    setResult(null)
    setError('')
    setSeconds(0)
    setRunning(true)
    const w = new Worker(new URL('../../lib/jadwal/solver.worker.ts', import.meta.url))
    worker.current = w
    w.onmessage = (e: MessageEvent<{ result?: SolveResult; error?: string }>) => {
      stop()
      if (!e.data.result) return setError(e.data.error ?? 'Gagal menyusun jadwal')
      setResult(e.data.result)
      change((d) => void (d.placed = e.data.result!.placed))
    }
    w.onerror = () => {
      stop()
      setError('Gagal menjalankan penyusun jadwal')
    }
    const input: SolveInput = {
      data: doc.data, classes: info.classes, teachers: info.teachers, locked, prefs: doc.prefs,
      timeLimitMs: limit * 1000, seed: seed.current++,
    }
    w.postMessage(input)
  }

  const className = (id: number) => ctx.classes.find((c) => c.id === id)?.name ?? '?'

  return (
    <div className="space-y-4">
      <Panel title="Buat otomatis" hint={locked.length ? `${locked.length} blok terkunci tidak akan dipindah.` : 'Aturan wajib selalu dipatuhi. Preferensi diusahakan.'}>
        <div className="grid gap-2 sm:grid-cols-2">
          {PREFS.map((p) => (
            <label key={p.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={doc.prefs[p.key]} onChange={(e) => change((d) => void (d.prefs[p.key] = e.target.checked))} />
              {p.label}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className={inputClass} value={limit} disabled={running} onChange={(e) => setLimit(Number(e.target.value))} aria-label="Batas waktu">
            <option value={10}>Batas 10 detik</option>
            <option value={30}>Batas 30 detik</option>
            <option value={90}>Batas 90 detik</option>
          </select>
          {running ? (
            <>
              <Button variant="outline" className="rounded-xl" onClick={stop}><Square className="size-4" /> Batal</Button>
              <span className="text-sm text-muted-foreground">Menyusun… {seconds} dtk</span>
            </>
          ) : (
            <Button className="rounded-xl" onClick={run} disabled={!ctx.list.length}><Wand2 className="size-4" /> Buat jadwal</Button>
          )}
        </div>
        {issues > 0 && (
          <p className="text-sm text-amber-700">Langkah Cek menemukan {issues} masalah. Perbaiki dulu agar jadwal bisa lengkap.</p>
        )}
        {error && <p className="text-sm text-rose-700">{error}</p>}
      </Panel>

      {result && (
        <Panel title={result.success ? 'Berhasil' : 'Belum berhasil'}>
          {result.success ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> Semua JP terpasang tanpa melanggar aturan wajib.</p>
          ) : (
            <div className="space-y-2 text-sm text-rose-700">
              {result.unplaced.length > 0 && <p className="font-medium">{result.unplaced.length} blok belum tertempatkan:</p>}
              <ul className="list-disc space-y-1 pl-5">
                {result.unplaced.map((u, i) => (
                  <li key={i}>{u.classIds.map(className).join(', ')} – {u.label} ({u.n} JP): {u.reason}</li>
                ))}
                {result.problems.map((x) => <li key={x}>{x}</li>)}
              </ul>
              <p className="text-muted-foreground">Tekan Buat lagi untuk mencoba susunan lain, atau longgarkan datanya.</p>
            </div>
          )}
          <Button variant="outline" className="rounded-xl" onClick={onEdit}>Lihat & edit jadwal</Button>
        </Panel>
      )}
    </div>
  )
}
