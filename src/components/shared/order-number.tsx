/** Kotak nomor urut: ketik angka lalu Enter atau pindah fokus */
export function OrderNumber({
  label,
  value,
  disabled,
  onCommit,
}: {
  label: string
  value: number
  disabled?: boolean
  onCommit: (n: number) => void
}) {
  return (
    <input
      key={value}
      type="number"
      min={1}
      max={999}
      defaultValue={value}
      disabled={disabled}
      aria-label={`Nomor urut ${label}`}
      title="Nomor urut"
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={(e) => {
        const n = Math.trunc(Number(e.target.value))
        if (n >= 1 && n <= 999 && n !== value) onCommit(n)
        else e.target.value = String(value)
      }}
      className="h-9 w-12 shrink-0 rounded-lg border border-input bg-background text-center text-sm font-bold text-slate-700 [appearance:textfield] disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none"
    />
  )
}
