'use client'

import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CONTACT_TYPES, MAX_CONTACTS, type ContactType, type SchoolContact } from '@/lib/school-profile'

/** Daftar kontak tambahan sekolah: bebas tambah/hapus. */
export function ContactsEditor({
  value,
  onChange,
}: {
  value: SchoolContact[]
  onChange: (v: SchoolContact[]) => void
}) {
  const update = (i: number, patch: Partial<SchoolContact>) =>
    onChange(value.map((c, j) => (j === i ? { ...c, ...patch } : c)))

  return (
    <div className="space-y-2">
      {value.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <Select value={c.type} onValueChange={(type) => update(i, { type: type as ContactType })}>
            <SelectTrigger className="h-10 w-[140px] shrink-0 rounded-xl" aria-label="Jenis kontak">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONTACT_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {c.type === 'lainnya' && (
            <Input
              value={c.label}
              onChange={(e) => update(i, { label: e.target.value })}
              placeholder="cth. Telegram"
              aria-label="Nama kontak"
              className="h-10 w-[130px] rounded-xl"
            />
          )}
          <Input
            value={c.value}
            onChange={(e) => update(i, { value: e.target.value })}
            placeholder={CONTACT_TYPES.find((t) => t.value === c.type)?.placeholder}
            aria-label="Isi kontak"
            className="h-10 min-w-[160px] flex-1 rounded-xl"
          />
          <button
            type="button"
            onClick={() => onChange(value.filter((_, j) => j !== i))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            aria-label="Hapus baris kontak"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      {value.length < MAX_CONTACTS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...value, { type: 'instagram', label: '', value: '' }])}
          className="gap-1.5 rounded-xl"
        >
          <Plus className="h-4 w-4" /> Tambah kontak
        </Button>
      )}
    </div>
  )
}
