'use client'

import { useQuery } from '@tanstack/react-query'
import { apiGet, qs } from '@/lib/api'
import { NumberTemplateInput } from '@/components/letters/number-template-input'
import { cn } from '@/lib/utils'

/** value kosong = otomatis mengikuti format sekolah */
export function LetterNumberField({
  value,
  onChange,
  manual,
  onManual,
  date,
  editing,
}: {
  value: string
  onChange: (v: string) => void
  /** true = "Tulis sendiri" */
  manual: boolean
  onManual: (v: boolean) => void
  date: string
  editing: { sequence: number | null; date: string } | null
}) {
  const q = useQuery({
    queryKey: ['letter-format', date],
    queryFn: () => apiGet<{ format: string; digits: number; next: string; sequence: number }>(`/letters/format${qs({ date })}`),
  })
  const keep = editing && editing.date.slice(0, 4) === date.slice(0, 4) ? editing.sequence : null

  return (
    <div className="space-y-2">
      {!editing && (
        <div className="flex gap-1.5">
          {[
            { label: 'Otomatis', on: false },
            { label: 'Tulis sendiri', on: true },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={manual === o.on}
              onClick={() => {
                onManual(o.on)
                if (!o.on) onChange('')
              }}
              className={cn('rounded-lg border px-3 py-1.5 text-xs font-semibold', manual === o.on ? 'border-rose-600 bg-rose-600 text-white' : 'border-border text-slate-500')}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {(manual || editing) && (
        <NumberTemplateInput
          value={value}
          onChange={onChange}
          date={date}
          preview={String(keep ?? q.data?.sequence ?? 1).padStart(q.data?.digits ?? 3, '0')}
        />
      )}
      {!manual && !editing && (
        <p className="text-xs text-muted-foreground">
          Nomor yang akan dipakai: <span className="font-mono font-semibold text-slate-700">{q.data?.next ?? '…'}</span>
        </p>
      )}
    </div>
  )
}
