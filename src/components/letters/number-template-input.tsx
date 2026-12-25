'use client'

import { useRef, useState } from 'react'
import { LETTER_TOKENS } from '@/lib/letter-number'
import { Input } from '@/components/ui/input'

const LABEL = { '{BULAN}': 'Bulan', '{ROMAWI}': 'Bulan romawi', '{TAHUN}': 'Tahun' } as const
const NOMOR = '{NOMOR}'

/**
 * Isian nomor surat. Nomor urut berupa kotak berwarna yang tidak bisa dihapus:
 * pengguna mengetik di kiri/kanannya atau memindahkannya ke posisi kursor.
 */
export function NumberTemplateInput({
  value,
  onChange,
  preview = '001',
}: {
  value: string
  onChange: (v: string) => void
  /** angka yang ditampilkan di dalam kotak nomor urut */
  preview?: string
}) {
  const [before, ...rest] = value.split(NOMOR)
  const locked = rest.length > 0
  const after = rest.join('')
  const beforeRef = useRef<HTMLInputElement>(null)
  const afterRef = useRef<HTMLInputElement>(null)
  const [side, setSide] = useState<'before' | 'after'>('before')

  const join = (b: string, a: string) => onChange(`${b.replaceAll(NOMOR, '')}${NOMOR}${a.replaceAll(NOMOR, '')}`)
  const cursor = () => {
    const el = side === 'before' ? beforeRef.current : afterRef.current
    const text = side === 'before' ? before : after
    return { el, text, at: el?.selectionStart ?? text.length }
  }

  function insert(token: string) {
    const { text, at } = cursor()
    const next = text.slice(0, at) + token + text.slice(at)
    if (!locked) onChange(next)
    else if (side === 'before') join(next, after)
    else join(before, next)
  }

  /** pindahkan kotak nomor ke posisi kursor */
  function moveHere() {
    const { text, at } = cursor()
    const pos = side === 'before' ? at : before.length + at
    const all = locked ? before + after : text
    join(all.slice(0, pos), all.slice(pos))
    setSide('before')
  }

  const cls = 'h-10 min-w-0 rounded-xl font-mono text-sm'
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Input ref={beforeRef} aria-label="Teks sebelum nomor urut" value={before} onFocus={() => setSide('before')}
          onChange={(e) => (locked ? join(e.target.value, after) : onChange(e.target.value))} className={`${cls} flex-1`} />
        {locked && (
          <>
            <span title="Nomor urut otomatis — tidak bisa dihapus"
              className="flex h-10 shrink-0 select-none items-center rounded-xl border-2 border-rose-600 bg-rose-600 px-3 font-mono text-sm font-bold text-white">
              {preview}
            </span>
            <Input ref={afterRef} aria-label="Teks sesudah nomor urut" value={after} onFocus={() => setSide('after')}
              onChange={(e) => join(before, e.target.value)} className={`${cls} flex-1`} />
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={moveHere} className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700">
          {locked ? 'Pindahkan nomor urut ke kursor' : '+ Nomor urut'}
        </button>
        {LETTER_TOKENS.filter((t) => t !== NOMOR).map((t) => (
          <button key={t} type="button" onClick={() => insert(t)} className="rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700 hover:bg-rose-100">
            + {LABEL[t as keyof typeof LABEL]}
          </button>
        ))}
      </div>
    </div>
  )
}
