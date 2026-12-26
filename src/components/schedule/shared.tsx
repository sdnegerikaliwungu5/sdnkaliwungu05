'use client'

import { DAY_NAMES, type Config, type Klass, type Lesson, type Placed } from '@/lib/jadwal/model'
import { cn } from '@/lib/utils'

export interface SubjectInfo {
  id: number
  name: string
  levels: number[]
}
export interface Payload {
  year: string
  semester: string
  classes: Klass[]
  teachers: { id: number; name: string }[]
  subjects: SubjectInfo[]
  classSubjects: Record<number, number[]>
  config: Config
  placed: Placed[]
  sig: string
  rev: number
}
export interface StepProps {
  data: Payload
  config: Config
  change: (fn: (c: Config) => void) => void
}
export interface BoardData {
  data: Payload
  config: Config
  lessons: Lesson[]
  placed: Placed[]
}

export const inputClass =
  'h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20'

export const uid = () => Math.random().toString(36).slice(2, 10)

export const nameMaps = (data: Payload) => ({
  subjects: { 0: 'Kokurikuler', ...Object.fromEntries(data.subjects.map((s) => [s.id, s.name])) } as Record<number, string>,
  teachers: Object.fromEntries(data.teachers.map((t) => [t.id, t.name])) as Record<number, string>,
})

export function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-bold text-slate-900">{title}</h2>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

export function Chip({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: React.ReactNode; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        'h-8 min-w-8 rounded-lg border px-2.5 text-xs font-semibold transition',
        on ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-500 hover:border-teal-400'
      )}
    >
      {children}
    </button>
  )
}

export const toggled = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function DayChips({ days, value, onChange }: { days: number; value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
        <Chip key={d} on={value.includes(d)} onClick={() => onChange(toggled(value, d))}>
          {DAY_NAMES[d].slice(0, 3)}
        </Chip>
      ))}
    </div>
  )
}

/** angka yang boleh dikosongkan sementara saat diketik */
export function NumberInput({ value, onChange, min, max, className, label }: {
  value: number | undefined
  onChange: (v: number | undefined) => void
  min: number
  max: number
  className?: string
  label: string
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      aria-label={label}
      // isian di luar batas baru dibetulkan saat ditinggalkan
      key={value ?? 'empty'}
      defaultValue={value ?? ''}
      onBlur={(e) => {
        const n = Math.round(Number(e.target.value))
        const next = e.target.value === '' ? undefined : Math.min(max, Math.max(min, n))
        e.target.value = String(next ?? '')
        if (next !== value) onChange(next)
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={cn(inputClass, 'w-20 text-center', className)}
    />
  )
}
