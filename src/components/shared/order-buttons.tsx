import { ChevronDown, ChevronUp } from 'lucide-react'

/** Tombol naik / turun untuk mengatur urutan */
export function OrderButtons({
  label,
  index,
  total,
  disabled,
  onMove,
}: {
  label: string
  index: number
  total: number
  disabled?: boolean
  onMove: (from: number, to: number) => void
}) {
  const cls = 'flex h-5 w-7 items-center justify-center rounded text-slate-400 hover:bg-muted hover:text-slate-700 disabled:opacity-25'
  return (
    <div className="flex shrink-0 flex-col">
      <button type="button" className={cls} aria-label={`Naikkan ${label}`} disabled={disabled || index === 0} onClick={() => onMove(index, index - 1)}>
        <ChevronUp className="h-4 w-4" />
      </button>
      <button type="button" className={cls} aria-label={`Turunkan ${label}`} disabled={disabled || index === total - 1} onClick={() => onMove(index, index + 1)}>
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  )
}

/** id dalam urutan baru setelah dua posisi ditukar */
export function swapIds(items: { id: number }[], from: number, to: number) {
  const ids = items.map((i) => i.id)
  ;[ids[from], ids[to]] = [ids[to], ids[from]]
  return ids
}
