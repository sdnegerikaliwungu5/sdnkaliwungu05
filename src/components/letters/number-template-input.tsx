'use client'

import { useRef } from 'react'
import { Check } from 'lucide-react'
import { formatLetterNumber, joinNumber, splitNumber } from '@/lib/letter-number'
import { Input } from '@/components/ui/input'
import { toISODate } from '@/lib/format'
import { cn } from '@/lib/utils'

const TOKENS = [
  { token: '{TAHUN}', shown: '[Tahun]', label: 'Tahun' },
  { token: '{BULAN}', shown: '[Bulan]', label: 'Bulan' },
  { token: '{ROMAWI}', shown: '[Romawi]', label: 'Bulan romawi' },
]
const show = (s: string) => TOKENS.reduce((a, t) => a.replaceAll(t.token, t.shown), s)
const hide = (s: string) => TOKENS.reduce((a, t) => a.replaceAll(t.shown, t.token), s).replaceAll('{NOMOR}', '')

/**
 * Isian nomor surat tanpa geser-geser: (1) ketik kode suratnya,
 * (2) klik contoh yang letak nomor urutnya sesuai.
 */
export function NumberTemplateInput({
  value,
  onChange,
  preview = '001',
  date = toISODate(new Date()),
}: {
  value: string
  onChange: (v: string) => void
  /** nomor urut yang ditampilkan pada contoh */
  preview?: string
  date?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const { text, index } = splitNumber(value)
  const parts = text ? text.split('/') : []
  // nomor di paling belakang tetap di belakang selama kode diketik
  const atEnd = !!parts.length && value.endsWith('{NOMOR}')
  const type = (next: string) => onChange(joinNumber(next, atEnd ? next.split('/').length : index))
  const fill = (s: string) => formatLetterNumber(s, 0, date, 1)

  function insert(shown: string) {
    const current = show(text)
    const at = ref.current?.selectionStart ?? current.length
    type(hide(current.slice(0, at) + shown + current.slice(at)))
  }

  const options = Array.from({ length: parts.length + 1 }, (_, i) => joinNumber(text, i))
  // format lama dengan nomor menempel pada teks tetap ditampilkan sebagai pilihan
  if (value.includes('{NOMOR}') && !options.includes(value)) options.unshift(value)

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-slate-700">1. Ketik kode suratnya (tanpa nomor urut)</p>
        <Input ref={ref} aria-label="Kode surat tanpa nomor urut" value={show(text)} placeholder="cth. 421.2/SDN3/2026"
          onChange={(e) => type(hide(e.target.value))} className="h-10 rounded-xl font-mono text-sm" />
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          Sisipkan otomatis:
          {TOKENS.map((t) => (
            <button key={t.token} type="button" onClick={() => insert(t.shown)} className="rounded-lg bg-rose-50 px-2 py-1 text-rose-700 hover:bg-rose-100">
              + {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-slate-700">2. Klik letak nomor urut yang benar</p>
        <div role="radiogroup" aria-label="Letak nomor urut" className="space-y-1.5">
          {options.map((o) => {
            const [before, after = ''] = o.split('{NOMOR}')
            const active = o === value
            return (
              <button key={o} type="button" role="radio" aria-checked={active} onClick={() => onChange(o)}
                className={cn('flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-sm',
                  active ? 'border-rose-600 bg-rose-50' : 'border-border hover:bg-muted')}>
                <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full border', active && 'border-rose-600 bg-rose-600 text-white')}>
                  {active && <Check className="size-3" />}
                </span>
                <span className="min-w-0 break-all">
                  {fill(before)}<b className="mx-0.5 rounded bg-rose-600 px-1 text-white">{preview}</b>{fill(after)}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Kotak merah = nomor urut otomatis.{parts.length < 2 && ' Pakai tanda / di kode surat agar nomor bisa ditaruh di tengah.'}
        </p>
      </div>
    </div>
  )
}
