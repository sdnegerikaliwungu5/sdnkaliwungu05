'use client'

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { buildDay, capacity, resolveDay, schoolDays, toTime } from '@/lib/jadwal/time'
import { DAY_NAMES, DEFAULT_SETTINGS, type Break, type DayRule, type LevelRule, type Settings } from '@/lib/jadwal/types'
import { Field, inputClass, Panel, type StepProps } from './shared'

const PRESETS = [
  { label: 'SD (35′)', jp: 35, end: '12:10' },
  { label: 'SMP (40′)', jp: 40, end: '14:00' },
  { label: 'SMA (45′)', jp: 45, end: '15:00' },
]

export function SettingsStep({ doc, info, change }: StepProps) {
  const [level, setLevel] = useState(0)
  const [day, setDay] = useState(0)
  const s = doc.data.settings
  const levels = [...new Set(info.classes.map((c) => c.level))].sort((a, b) => a - b)
  const showLevel = level || levels[0] || 1
  const showDay = day || 1
  const plan = resolveDay(s, level || 0, day || 0)

  /** aturan yang sedang diubah, sesuai cakupan terpilih */
  const rule: DayRule = level ? (day ? s.levels[level]?.days?.[day] : s.levels[level]) ?? {} : day ? s.days[day] ?? {} : s.base

  function edit(fn: (r: DayRule) => void) {
    change((d) => {
      const st: Settings = d.data.settings
      if (!level && !day) return fn(st.base)
      if (!level) return fn((st.days[day] ??= {}))
      const lv: LevelRule = (st.levels[level] ??= {})
      if (!day) return fn(lv)
      fn(((lv.days ??= {})[day] ??= {}))
    })
  }
  function set<K extends keyof DayRule>(key: K, value: DayRule[K] | undefined) {
    const isBase = !level && !day
    if (isBase && (value === undefined || key === 'ceremony')) return
    edit((r) => {
      if (value === undefined) delete r[key]
      else r[key] = value
    })
  }

  const breaks = rule.breaks ?? plan.breaks
  const setBreak = (i: number, patch: Partial<Break>) => set('breaks', breaks.map((b, j) => (j === i ? { ...b, ...patch } : b)))
  const periods = buildDay(resolveDay(s, showLevel, showDay))
  const overridden = !!(level || day) && Object.keys(rule).length > 0

  return (
    <div className="space-y-4">
      <Panel title="Umum" hint="Pilih jenjang untuk mengisi durasi JP dan jam pulang sekaligus.">
        <div className="flex flex-wrap items-end gap-2">
          {PRESETS.map((p) => (
            <Button key={p.label} variant={s.base.jp === p.jp ? 'default' : 'outline'} size="sm" className="rounded-xl"
              onClick={() => change((d) => void Object.assign(d.data.settings.base, { jp: p.jp, end: p.end }))}>
              {p.label}
            </Button>
          ))}
          <Field label="Hari sekolah">
            <select className={inputClass} value={s.schoolDays}
              onChange={(e) => change((d) => void (d.data.settings.schoolDays = Number(e.target.value) as 5 | 6))}>
              <option value={5}>5 hari (Senin–Jumat)</option>
              <option value={6}>6 hari (Senin–Sabtu)</option>
            </select>
          </Field>
          <Button variant="ghost" size="sm" onClick={() => change((d) => void (d.data.settings = structuredClone(DEFAULT_SETTINGS)))}>
            Kembalikan bawaan
          </Button>
        </div>
      </Panel>

      <Panel title="Waktu" hint="Aturan kelas/hari tertentu menimpa aturan umum. Contoh: pilih hari Jumat untuk mengubah jam pulang Jumat.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Field label="Kelas">
            <select className={inputClass} value={level} onChange={(e) => setLevel(Number(e.target.value))}>
              <option value={0}>Semua kelas</option>
              {levels.map((l) => <option key={l} value={l}>Kelas {l}</option>)}
            </select>
          </Field>
          <Field label="Hari">
            <select className={inputClass} value={day} onChange={(e) => setDay(Number(e.target.value))}>
              <option value={0}>Semua hari</option>
              {DAY_NAMES.slice(1).map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
            </select>
          </Field>
          {!!level && !day && (
            <Field label="Hari sekolah kelas ini">
              <select className={inputClass} value={s.levels[level]?.schoolDays ?? ''}
                onChange={(e) => change((d) => {
                  const lv = (d.data.settings.levels[level] ??= {})
                  if (e.target.value) lv.schoolDays = Number(e.target.value) as 5 | 6
                  else delete lv.schoolDays
                })}>
                <option value="">Ikut umum</option>
                <option value={5}>5 hari</option>
                <option value={6}>6 hari</option>
              </select>
            </Field>
          )}
          <Field label="Durasi 1 JP (menit)">
            <input className={inputClass} type="number" min={20} max={90} list="jp-choices" value={rule.jp ?? plan.jp}
              onChange={(e) => {
                const n = Math.trunc(Number(e.target.value))
                if (n >= 20 && n <= 90) set('jp', n)
              }} />
            <datalist id="jp-choices"><option value="35" /><option value="40" /><option value="45" /></datalist>
          </Field>
          <Field label="Jam masuk">
            <input className={inputClass} type="time" value={rule.start ?? plan.start} onChange={(e) => set('start', e.target.value || undefined)} />
          </Field>
          <Field label="Batas jam pulang">
            <input className={inputClass} type="time" value={rule.end ?? plan.end} onChange={(e) => set('end', e.target.value || undefined)} />
          </Field>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Istirahat</p>
          {breaks.map((b, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              Setelah JP ke-
              <input className={`${inputClass} w-16`} type="number" min={1} max={20} value={b.afterJp}
                onChange={(e) => Number(e.target.value) >= 1 && setBreak(i, { afterJp: Math.min(20, Math.trunc(Number(e.target.value))) })} />
              selama
              <input className={`${inputClass} w-20`} type="number" min={1} max={120} value={b.minutes}
                onChange={(e) => Number(e.target.value) >= 1 && setBreak(i, { minutes: Math.min(120, Math.trunc(Number(e.target.value))) })} />
              menit
              <Button variant="ghost" size="icon" aria-label="Hapus istirahat" onClick={() => set('breaks', breaks.filter((_, j) => j !== i))}>
                <X className="size-4" />
              </Button>
            </div>
          ))}
          {breaks.length < 6 && (
            <Button variant="outline" size="sm" className="rounded-xl"
              onClick={() => set('breaks', [...breaks, { afterJp: (breaks.at(-1)?.afterJp ?? 0) + 2, minutes: 15 }])}>
              <Plus className="size-4" /> Istirahat
            </Button>
          )}
        </div>

        {!!day && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Upacara / pembiasaan</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!plan.ceremony}
                onChange={(e) => set('ceremony', e.target.checked ? { name: 'Pembiasaan', minutes: plan.jp, countsJp: false } : null)} />
              Ada di awal hari {DAY_NAMES[day]}
            </label>
            {plan.ceremony && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <input className={`${inputClass} w-40`} maxLength={40} value={plan.ceremony.name} aria-label="Nama kegiatan"
                  onChange={(e) => set('ceremony', { ...plan.ceremony!, name: e.target.value })} />
                <input className={`${inputClass} w-20`} type="number" min={1} max={120} value={plan.ceremony.minutes} aria-label="Lama (menit)"
                  onChange={(e) => Number(e.target.value) >= 1 && set('ceremony', { ...plan.ceremony!, minutes: Math.min(120, Math.trunc(Number(e.target.value))) })} />
                menit
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={plan.ceremony.countsJp} onChange={(e) => set('ceremony', { ...plan.ceremony!, countsJp: e.target.checked })} />
                  dihitung 1 JP
                </label>
              </div>
            )}
          </div>
        )}
        {overridden && (
          <Button variant="ghost" size="sm"
            onClick={() => edit((r) => {
              for (const k of ['jp', 'start', 'end', 'breaks', 'ceremony'] as const) delete r[k]
            })}>
            Hapus aturan khusus ini
          </Button>
        )}
      </Panel>

      <Panel title={`Pratinjau kelas ${showLevel}, ${DAY_NAMES[showDay]}`}
        hint={schoolDays(s, showLevel).includes(showDay) ? `${capacity(periods)} JP pelajaran` : 'Bukan hari sekolah'}>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {periods.map((p) => (
            <span key={p.start} className={`rounded-lg border px-2 py-1 ${p.type === 'jp' ? 'bg-teal-50 text-teal-800' : 'bg-muted text-muted-foreground'}`}>
              {p.type === 'jp' ? `JP ${p.no}` : p.label} {toTime(p.start)}–{toTime(p.end)}
            </span>
          ))}
        </div>
      </Panel>
    </div>
  )
}
