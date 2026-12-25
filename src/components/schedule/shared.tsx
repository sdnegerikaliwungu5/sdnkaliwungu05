'use client'

import type { ReactNode } from 'react'
import type { Context, Klass, Person, Pupil } from '@/lib/jadwal/engine'
import type { ScheduleDoc } from '@/lib/jadwal/types'

export interface Info {
  classes: (Klass & { homeroomId: number | null })[]
  teachers: (Person & { nip: string | null })[]
  pupils: Pupil[]
  subjects: { classId: number; names: string[] }[]
}
export interface StepProps {
  doc: ScheduleDoc
  info: Info
  ctx: Context
  change: (fn: (draft: ScheduleDoc) => void) => void
}

export const inputClass = 'h-10 min-w-0 rounded-xl border bg-background px-2.5 text-sm'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      {children}
    </label>
  )
}

export function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div>
        <h3 className="font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}
