'use client'

import { useRef } from 'react'
import { LETTER_TOKENS } from '@/lib/letter-number'
import { Input } from '@/components/ui/input'

const LABEL: Record<(typeof LETTER_TOKENS)[number], string> = {
  '{NOMOR}': 'Nomor urut',
  '{BULAN}': 'Bulan',
  '{ROMAWI}': 'Bulan romawi',
  '{TAHUN}': 'Tahun',
}

/** Isian nomor surat; tombol menyisipkan bagian otomatis di posisi kursor */
export function NumberTemplateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)

  function insert(token: string) {
    const el = ref.current
    const from = el?.selectionStart ?? value.length
    const to = el?.selectionEnd ?? from
    // {NOMOR} hanya satu: tombolnya memindahkan ke posisi kursor
    const clean = (s: string) => (token === '{NOMOR}' ? s.replaceAll(token, '') : s)
    const head = clean(value.slice(0, from)) + token
    onChange(head + clean(value.slice(to)))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(head.length, head.length)
    })
  }

  return (
    <div className="space-y-1.5">
      <Input ref={ref} aria-label="Format nomor" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-xl font-mono text-sm" />
      <div className="flex flex-wrap gap-1.5">
        {LETTER_TOKENS.map((t) => (
          <button key={t} type="button" onClick={() => insert(t)} className="rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700 hover:bg-rose-100">
            + {LABEL[t]}
          </button>
        ))}
      </div>
    </div>
  )
}
