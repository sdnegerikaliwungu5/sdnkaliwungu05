'use client'

import { useQuery } from '@tanstack/react-query'
import { apiGet, qs } from '@/lib/api'
import { formatLetterNumber } from '@/lib/letter-number'
import { NumberTemplateInput } from '@/components/letters/number-template-input'
import { cn } from '@/lib/utils'

/** value kosong = otomatis mengikuti format sekolah */
export function LetterNumberField({
  value,
  onChange,
  date,
  editing,
}: {
  value: string
  onChange: (v: string) => void
  date: string
  editing: { sequence: number | null; date: string } | null
}) {
  const q = useQuery({
    queryKey: ['letter-format', date],
    queryFn: () => apiGet<{ format: string; digits: number; next: string; sequence: number }>(`/letters/format${qs({ date })}`),
  })
  const keep = editing && editing.date.slice(0, 4) === date.slice(0, 4) ? editing.sequence : null
  const preview = q.data && value ? formatLetterNumber(value, keep ?? q.data.sequence, date, q.data.digits) : ''
  const valid = value.split('{NOMOR}').length === 2

  return (
    <div className="space-y-2">
      {!editing && (
        <div className="flex gap-1.5">
          {[
            { label: 'Otomatis', active: !value, next: '' },
            { label: 'Tulis sendiri', active: !!value, next: value || q.data?.format || '{NOMOR}' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={o.active}
              onClick={() => onChange(o.next)}
              className={cn('rounded-lg border px-3 py-1.5 text-xs font-semibold', o.active ? 'border-rose-600 bg-rose-600 text-white' : 'border-border text-slate-500')}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {(value || editing) && (
        <NumberTemplateInput
          value={value}
          onChange={onChange}
          preview={String(keep ?? q.data?.sequence ?? 1).padStart(q.data?.digits ?? 3, '0')}
        />
      )}
      <p className="text-xs text-muted-foreground">
        {!value && !editing ? (
          <>Nomor yang akan dipakai: <span className="font-mono font-semibold text-slate-700">{q.data?.next ?? '…'}</span></>
        ) : valid ? (
          <>Hasil: <span className="font-mono font-semibold text-slate-700">{preview || '…'}</span></>
        ) : (
          'Sisipkan "Nomor urut" agar nomor berlanjut otomatis.'
        )}
      </p>
    </div>
  )
}
