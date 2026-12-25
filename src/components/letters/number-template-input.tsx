'use client'

import { useRef, useState } from 'react'
import { GripVertical, Plus } from 'lucide-react'
import { LETTER_TOKENS } from '@/lib/letter-number'
import { Input } from '@/components/ui/input'

const LABEL = { '{BULAN}': 'Bulan', '{ROMAWI}': 'Bulan romawi', '{TAHUN}': 'Tahun' } as const
const NOMOR = '{NOMOR}'

/** posisi kursor teks pada <input> dari koordinat tetikus (untuk melepas kotak nomor) */
function caretIndexFromDrop(el: HTMLInputElement, x: number, y: number): number {
  const rect = el.getBoundingClientRect()
  if (y < rect.top - 6 || y > rect.bottom + 6) return el.value.length

  // API peramban — hanya dipakai bila tepat mengenai input itu sendiri
  try {
    const range = document.caretRangeFromPoint?.(x, y)
    if (range && (range.startContainer === el || (range.startContainer?.nodeType === 3 && el.contains(range.startContainer)))) {
      return Math.min(Math.max(range.startOffset, 0), el.value.length)
    }
    const doc = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    }
    const pos = doc.caretPositionFromPoint?.(x, y)
    if (pos && (pos.offsetNode === el || (pos.offsetNode?.nodeType === 3 && el.contains(pos.offsetNode)))) {
      return Math.min(Math.max(pos.offset, 0), el.value.length)
    }
  } catch {
    // lanjut ke pengukuran kanvas
  }

  // ukur lebar teks memakai kanvas dengan font yang sama → cari posisi kursor terdekat
  try {
    const style = getComputedStyle(el)
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return el.value.length
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    try {
      ctx.letterSpacing = style.letterSpacing
    } catch {
      // letterSpacing belum didukung — ukur tanpanya
    }
    const startX = rect.left + parseFloat(style.paddingLeft || '0') + parseFloat(style.borderLeftWidth || '0')
    const px = x - startX + el.scrollLeft
    if (px <= 0) return 0
    let lo = 0
    let hi = el.value.length
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (ctx.measureText(el.value.slice(0, mid)).width <= px) lo = mid
      else hi = mid - 1
    }
    return lo
  } catch {
    return el.value.length
  }
}

/**
 * Isian nomor surat. Nomor urut berupa kotak merah yang bisa ditarik (drag & drop)
 * ke posisi mana pun di antara teks: lepas tepat di tempat yang diinginkan pada
 * kotak teks kiri atau kanan. Kotak ini tidak bisa dihapus — hanya dipindah.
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
  const [dragging, setDragging] = useState(false)
  const [over, setOver] = useState<'before' | 'after' | null>(null)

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

  function addNumber() {
    // belum ada kotak nomor → tambahkan di posisi kursor
    const { text, at } = cursor()
    if (!locked) join(text.slice(0, at), text.slice(at))
    setSide('before')
  }

  /** lepas kotak nomor pada salah satu kotak teks → nomor mendarat di titik tersebut */
  function dropNumber(target: 'before' | 'after', e: React.DragEvent<HTMLInputElement>) {
    e.preventDefault()
    e.stopPropagation()
    setOver(null)
    setDragging(false)
    const el = target === 'before' ? beforeRef.current : afterRef.current
    if (!el) return
    const at = caretIndexFromDrop(el, e.clientX, e.clientY)
    if (target === 'before') join(before.slice(0, at), before.slice(at) + after)
    else join(before + after.slice(0, at), after.slice(at))
    el.focus()
    try {
      el.setSelectionRange(Math.min(at, el.value.length), Math.min(at, el.value.length))
    } catch {
      // sebagian browser menolak setSelectionRange saat drop — abaikan
    }
  }

  const dragOver = (target: 'before' | 'after') => (e: React.DragEvent<HTMLInputElement>) => {
    if (!dragging) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setOver(target)
  }

  const cls = 'h-10 min-w-0 rounded-xl font-mono text-sm transition-colors'
  const dropCls = (target: 'before' | 'after') =>
    dragging ? (over === target ? 'border-rose-400 ring-2 ring-rose-200' : 'border-dashed border-rose-300') : ''

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Input
          ref={beforeRef}
          aria-label="Teks sebelum nomor urut"
          value={before}
          onFocus={() => setSide('before')}
          onChange={(e) => (locked ? join(e.target.value, after) : onChange(e.target.value))}
          onDragOver={dragOver('before')}
          onDragLeave={() => setOver((o) => (o === 'before' ? null : o))}
          onDrop={(e) => dropNumber('before', e)}
          className={`${cls} flex-1 ${dropCls('before')}`}
        />
        {locked && (
          <>
            <span
              title="Nomor urut otomatis — tarik untuk memindahkannya"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', 'nomor-urut')
                e.dataTransfer.effectAllowed = 'move'
                setDragging(true)
              }}
              onDragEnd={() => {
                setDragging(false)
                setOver(null)
              }}
              className="flex h-10 shrink-0 cursor-grab select-none items-center gap-1 rounded-xl border-2 border-rose-600 bg-rose-600 px-2.5 font-mono text-sm font-bold text-white shadow-sm active:cursor-grabbing"
            >
              <GripVertical className="size-3.5 opacity-80" aria-hidden />
              {preview}
            </span>
            <Input
              ref={afterRef}
              aria-label="Teks sesudah nomor urut"
              value={after}
              onFocus={() => setSide('after')}
              onChange={(e) => join(before, e.target.value)}
              onDragOver={dragOver('after')}
              onDragLeave={() => setOver((o) => (o === 'after' ? null : o))}
              onDrop={(e) => dropNumber('after', e)}
              className={`${cls} flex-1 ${dropCls('after')}`}
            />
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {!locked ? (
          <button type="button" onClick={addNumber} className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700">
            <Plus className="mr-0.5 inline size-3" /> Nomor urut
          </button>
        ) : (
          <span className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700">
            Tarik kotak <GripVertical className="inline size-3 align-[-2px]" /> {preview} untuk meletakkannya di antara teks
          </span>
        )}
        {LETTER_TOKENS.filter((t) => t !== NOMOR).map((t) => (
          <button key={t} type="button" onClick={() => insert(t)} className="rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700 hover:bg-rose-100">
            + {LABEL[t as keyof typeof LABEL]}
          </button>
        ))}
      </div>
    </div>
  )
}
