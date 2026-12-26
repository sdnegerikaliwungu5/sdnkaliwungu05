'use client'

import { useState } from 'react'
import { BookOpen, Loader2, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { tidy } from '@/lib/jadwal/tidy'
import { buildDay, resolveDay, toTime } from '@/lib/jadwal/time'
import { DAY_NAMES, type Break, type Settings } from '@/lib/jadwal/types'
import { QuickLoads } from './quick-loads'
import { SubjectsManager } from './subjects-manager'
import { Field, inputClass, Panel, type StepProps } from './shared'

/** angka yang baru diterapkan saat selesai diketik */
function Num({ value, min, max, onCommit }: { value: number; min: number; max: number; onCommit: (n: number) => void }) {
  return (
    <input key={value} className={`${inputClass} w-full`} type="number" inputMode="numeric" min={min} max={max} defaultValue={value}
      onBlur={(e) => {
        const n = Math.trunc(Number(e.target.value))
        if (e.target.value !== '' && n >= min && n <= max) onCommit(n)
        else e.target.value = String(value)
      }} />
  )
}

/** Satu layar: jam sekolah → jumlah JP → buat otomatis */
export function SimpleSetup({ year, onSubjectsChanged, onDone, onAdvanced, ...props }: StepProps & {
  year: string
  onSubjectsChanged: () => void
  onDone: () => void
  onAdvanced: () => void
}) {
  const { doc, info, ctx, change } = props
  const [subjects, setSubjects] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const s = doc.data.settings
  const edit = (fn: (st: Settings) => void) => change((d) => fn(d.data.settings))

  /** istirahat ke-1 dan ke-2; "setelah JP" 0 = tidak ada */
  const setBreak = (i: number, patch: Partial<Break>) =>
    edit((st) => {
      const two = [0, 1].map((k) => st.base.breaks[k] ?? { afterJp: 0, minutes: 15 })
      two[i] = { ...two[i], ...patch }
      st.base.breaks = two.filter((b) => b.afterJp > 0).sort((a, b) => a.afterJp - b.afterJp)
    })
  const friday = s.days['5']?.end ?? s.base.end

  function run() {
    if (doc.placed.length && !confirm('Jadwal yang ada akan disusun ulang, termasuk yang dikunci. Lanjutkan?')) return
    setBusy(true)
    setProblems([])
    // beri jeda agar tulisan "Menyusun…" sempat tampil
    setTimeout(() => {
      const result = tidy(ctx, info.teachers, doc.prefs, 6000, Date.now() % 100000 || 1)
      setBusy(false)
      if ('problems' in result) return setProblems(result.problems)
      change((d) => void (d.placed = result.placed))
      // selisih jam pulang terjauh (di luar Jumat) di antara semua kelas
      const gap = Math.max(0, ...info.classes.map((c) => {
        const ends = [1, 2, 3, 4, 6].flatMap((day) => {
          const mine = result.placed.filter((p) => p.day === day && ctx.byRef.get(p.ref)!.classIds.includes(c.id))
          return mine.length ? [Math.max(...mine.map((p) => p.end))] : []
        })
        return ends.length ? Math.max(...ends) - Math.min(...ends) : 0
      }))
      toast.success('Jadwal jadi', {
        description: gap > s.base.jp + 15
          ? `Jam pulang berbeda sampai ${gap} menit karena susunan JP.${s.base.breaks[0]?.afterJp === 3 ? ' Geser blok bila perlu.' : ' Coba pindahkan istirahat ke setelah JP ke-3.'}`
          : 'Kurang pas? Geser saja bloknya.',
      })
      onDone()
    }, 50)
  }

  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        <Panel title="1. Jam sekolah">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="1 JP (menit)">
              <Num value={s.base.jp} min={20} max={90} onCommit={(n) => edit((st) => void (st.base.jp = n))} />
            </Field>
            <Field label="Jam masuk">
              <input className={inputClass} type="time" value={s.base.start} onChange={(e) => e.target.value && edit((st) => void (st.base.start = e.target.value))} />
            </Field>
            <Field label="Paling lambat pulang">
              <input className={inputClass} type="time" value={s.base.end} onChange={(e) => e.target.value && edit((st) => void (st.base.end = e.target.value))} />
            </Field>
            <Field label="Pulang hari Jumat">
              <input className={inputClass} type="time" value={friday} onChange={(e) => e.target.value && edit((st) => void ((st.days['5'] ??= {}).end = e.target.value))} />
            </Field>
            {[0, 1].map((i) => (
              <div key={i} className="col-span-2 grid grid-cols-2 gap-3">
                <Field label={`Istirahat ${i + 1}: setelah JP ke- (0 = tidak ada)`}>
                  <Num value={s.base.breaks[i]?.afterJp ?? 0} min={0} max={12} onCommit={(n) => setBreak(i, { afterJp: n })} />
                </Field>
                <Field label="Lamanya (menit)">
                  <Num value={s.base.breaks[i]?.minutes ?? 15} min={5} max={60} onCommit={(n) => setBreak(i, { minutes: n })} />
                </Field>
              </div>
            ))}
            <Field label="Hari sekolah">
              <select className={inputClass} value={s.schoolDays} onChange={(e) => edit((st) => void (st.schoolDays = Number(e.target.value) as 5 | 6))}>
                <option value={5}>Senin–Jumat</option>
                <option value={6}>Senin–Sabtu</option>
              </select>
            </Field>
            <label className="col-span-2 flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" checked={!!s.days['1']?.ceremony}
                onChange={(e) => edit((st) => void ((st.days['1'] ??= {}).ceremony = e.target.checked ? { name: 'Upacara', minutes: st.base.jp, countsJp: true } : null))} />
              Senin ada upacara (memakai JP ke-1)
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            Contoh hari {DAY_NAMES[2]}: {buildDay(resolveDay(s, info.classes[0]?.level ?? 1, 2))
              .map((p) => `${p.type === 'jp' ? `JP ${p.no}` : p.label} ${toTime(p.start)}`).join(' · ')}
          </p>
        </Panel>

        <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setSubjects((v) => !v)}>
          <BookOpen className="size-4" /> {subjects ? 'Tutup daftar mata pelajaran' : 'Tambah / ubah mata pelajaran'}
        </Button>
        {subjects && <SubjectsManager info={info} year={year} onSubjectsChanged={onSubjectsChanged} />}

        <QuickLoads {...props} />

        {!!problems.length && (
          <ul role="alert" className="space-y-1 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
            {problems.map((x) => <li key={x}>• {x}</li>)}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/40 px-5 py-3">
        <Button variant="ghost" size="sm" className="rounded-xl text-muted-foreground" onClick={onAdvanced}>
          Pengaturan lanjutan
        </Button>
        <Button size="lg" className="gap-2 rounded-xl bg-teal-600 text-white hover:bg-teal-700" disabled={busy} onClick={run}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
          {busy ? 'Menyusun…' : 'Buat Jadwal Otomatis'}
        </Button>
      </div>
    </>
  )
}
