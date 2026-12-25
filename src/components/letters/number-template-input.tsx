'use client'

import { useRef, useState } from 'react'
import { formatLetterNumber, LETTER_TOKENS } from '@/lib/letter-number'
import { toISODate } from '@/lib/format'
import { cn } from '@/lib/utils'

const TOKEN = /(\{(?:NOMOR|BULAN|ROMAWI|TAHUN)\})/
// kolom isian dan lapisan warnanya harus persis sama agar hurufnya berimpit
const TEXT = 'px-3 font-mono text-base leading-10 whitespace-pre'

/**
 * Isian nomor surat: ketik bebas, nomor urut ditulis sebagai {NOMOR}.
 * Bagian dalam kurung kurawal diberi warna agar mudah dibedakan.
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
  const [scroll, setScroll] = useState(0)
  const valid = value.split('{NOMOR}').length === 2
  const type = (v: string) => onChange(v.replace(/\{(nomor|bulan|romawi|tahun)\}/gi, (t) => t.toUpperCase()))

  function insert(token: string) {
    const el = ref.current
    const at = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? at
    type(value.slice(0, at) + token + value.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(at + token.length, at + token.length)
    })
  }

  return (
    <div className="space-y-1.5">
      <div className={cn('relative h-10 overflow-hidden rounded-xl border bg-background focus-within:ring-2',
        valid ? 'border-input focus-within:ring-rose-200' : 'border-rose-500 focus-within:ring-rose-200')}>
        <div aria-hidden className={cn('pointer-events-none absolute inset-y-0 left-0 min-w-full text-slate-900', TEXT)}
          style={{ transform: `translateX(-${scroll}px)` }}>
          {value.split(TOKEN).map((part, i) =>
            TOKEN.test(part) ? (
              <span key={i} className={cn('rounded-sm', part === '{NOMOR}' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-600')}>{part}</span>
            ) : part
          )}
        </div>
        <input ref={ref} value={value} aria-label="Nomor surat" aria-invalid={!valid} spellCheck={false} autoCapitalize="off"
          placeholder="cth. 421.2/{NOMOR}/SDN3-{TAHUN}"
          onChange={(e) => type(e.target.value)}
          onScroll={(e) => setScroll(e.currentTarget.scrollLeft)}
          onSelect={(e) => setScroll(e.currentTarget.scrollLeft)}
          className={cn('relative h-full w-full bg-transparent text-transparent caret-slate-900 outline-none placeholder:text-muted-foreground', TEXT)} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        Sisipkan:
        {LETTER_TOKENS.map((t) => (
          <button key={t} type="button" onClick={() => insert(t)} disabled={t === '{NOMOR}' && value.includes(t)}
            className={cn('rounded-lg px-2 py-1 font-mono disabled:opacity-40',
              t === '{NOMOR}' ? 'bg-rose-100 text-rose-700' : 'bg-blue-50 text-blue-700')}>
            {t}
          </button>
        ))}
      </div>

      {valid ? (
        <p className="text-xs text-muted-foreground">
          Hasil: <span className="font-mono font-semibold text-slate-700">
            {formatLetterNumber(value.replace('{NOMOR}', preview), 0, date, 1)}
          </span>
        </p>
      ) : (
        <p className="text-xs font-medium text-rose-600">
          Wajib ada tepat satu {'{NOMOR}'} sebagai tempat nomor urut. Belum bisa disimpan.
        </p>
      )}
    </div>
  )
}
