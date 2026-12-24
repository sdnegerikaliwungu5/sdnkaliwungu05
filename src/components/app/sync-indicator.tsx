'use client'

import { AlertTriangle, CloudCheck, CloudOff, Loader2 } from 'lucide-react'
import { discardPending, drain, useSync } from '@/lib/sync'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Ikon awan kecil: apakah semua perubahan sudah sampai di database */
export function SyncIndicator() {
  const { queued, active, stuck, errors } = useSync()
  const pending = queued + active

  const state = errors.length
    ? { Icon: AlertTriangle, cls: 'text-rose-600 bg-rose-50', label: 'Ada yang gagal disimpan' }
    : stuck && queued
      ? { Icon: CloudOff, cls: 'text-amber-600 bg-amber-50', label: 'Belum terunggah, mencoba lagi' }
      : pending
        ? { Icon: Loader2, cls: 'text-blue-600 bg-blue-50', label: 'Menyimpan…' }
        : { Icon: CloudCheck, cls: 'text-emerald-600', label: 'Semua perubahan tersimpan' }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={state.label}
          title={state.label}
          className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl px-2 ${state.cls}`}
        >
          <state.Icon className={`h-[18px] w-[18px] ${state.Icon === Loader2 ? 'animate-spin' : ''}`} />
          {pending > 0 && <span className="text-xs font-bold">{pending}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl">
        <DropdownMenuLabel>
          <p role="status" className="text-sm font-semibold text-slate-800">{state.label}</p>
          {queued > 0 && (
            <p className="text-xs font-normal text-muted-foreground">
              {queued} isian tersimpan di perangkat ini, belum sampai di database.
            </p>
          )}
          {errors.map((e, i) => (
            <p key={i} className="mt-1 text-xs font-normal text-rose-600">{e}</p>
          ))}
        </DropdownMenuLabel>
        {queued > 0 && <DropdownMenuItem onClick={() => void drain()}>Coba unggah sekarang</DropdownMenuItem>}
        {queued > 0 && stuck && (
          <DropdownMenuItem
            className="text-rose-600"
            onClick={() => window.confirm(`Buang ${queued} isian yang belum terunggah?`) && discardPending()}
          >
            Buang yang belum terunggah
          </DropdownMenuItem>
        )}
        {errors.length > 0 && (
          <DropdownMenuItem onClick={() => useSync.setState({ errors: [] })}>Mengerti, tutup pesan</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
