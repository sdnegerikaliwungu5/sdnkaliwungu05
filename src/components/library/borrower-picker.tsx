'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiGet, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export interface Borrower {
  name: string
  info: string
  /** terisi untuk siswa aktif */
  studentId?: number
  /** terisi untuk peminjam umum */
  borrowerName?: string
}

interface Student {
  id: number
  name: string
  nis: string
  classroom?: { name: string } | null
}

/** Pilih peminjam: Siswa (hanya yang aktif) atau Umum (ketik nama) */
export function BorrowerPicker({
  value,
  onChange,
  requireQuery = false,
}: {
  value: Borrower | null
  onChange: (v: Borrower | null) => void
  requireQuery?: boolean
}) {
  const [kind, setKind] = useState<'siswa' | 'umum'>(value?.borrowerName ? 'umum' : 'siswa')

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1" role="group" aria-label="Kategori peminjam">
        {(['siswa', 'umum'] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k)
              onChange(null)
            }}
            className={cn('h-9 rounded-lg text-sm font-medium', kind === k ? 'bg-indigo-600 text-white' : 'text-slate-600')}
          >
            {k === 'siswa' ? 'Siswa' : 'Umum'}
          </button>
        ))}
      </div>

      {kind === 'umum' ? (
        <>
          <Input
            value={value?.borrowerName ?? ''}
            maxLength={80}
            onChange={(e) => {
              const text = e.target.value
              onChange(text.trim() ? { name: text.trim(), info: 'Umum', borrowerName: text } : null)
            }}
            placeholder="Nama peminjam (guru, orang tua, alumni…)"
            aria-label="Nama peminjam umum"
            className="h-11 rounded-xl"
          />
        </>
      ) : value?.studentId ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">{value.name}</p>
            <p className="text-xs text-muted-foreground">{value.info}</p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(null)}>
            Ganti
          </Button>
        </div>
      ) : (
        <StudentSearch requireQuery={requireQuery} onPick={(s) => onChange({ studentId: s.id, name: s.name, info: `${s.nis} · Kelas ${s.classroom?.name ?? '-'}` })} />
      )}
    </div>
  )
}

export function StudentSearch({ onPick, requireQuery = false }: { onPick: (s: Student) => void; requireQuery?: boolean }) {
  const [search, setSearch] = useState('')
  const debounced = useDebounced(search.trim())
  // di mode pengunjung daftar nama baru muncul setelah mengetik
  const enabled = !requireQuery || debounced.length >= 2
  const studentsQ = useQuery({
    queryKey: ['students-active', debounced],
    queryFn: () => apiGet<{ data: Student[] }>(`/students${qs({ all: 1, status: 'Aktif', q: debounced })}`),
    enabled,
  })

  return (
    <div className="space-y-2">
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ketik nama atau NIS siswa…" aria-label="Cari siswa" className="h-11 rounded-xl" />
      {enabled && (
        <div className="max-h-48 overflow-y-auto rounded-xl border border-border/70 p-1">
          {studentsQ.isLoading ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Memuat daftar siswa…</p>
          ) : !studentsQ.data?.data.length ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Siswa aktif tidak ditemukan.</p>
          ) : (
            studentsQ.data.data.slice(0, 40).map((s) => (
              <button key={s.id} type="button" onClick={() => onPick(s)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                <span className="block truncate text-sm font-medium text-slate-800">{s.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {s.nis} · Kelas {s.classroom?.name ?? '-'}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
