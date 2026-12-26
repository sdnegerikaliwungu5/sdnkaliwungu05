'use client'

import { useEffect } from 'react'
import { AlertTriangle, CloudOff, X } from 'lucide-react'
import { discardOp, loadOffline, useOffline } from '@/lib/library/offline-store'
import { formatDateIDShort } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Catatan mode pengunjung yang belum terkirim atau ditolak server */
export function SyncNotice({ className }: { className?: string }) {
  const { ops, problem } = useOffline()
  useEffect(() => {
    void loadOffline()
  }, [])
  const failed = ops.filter((o) => o.error)
  const waiting = ops.length - failed.length
  if (!ops.length && !problem) return null

  return (
    <div className={cn('mb-4 space-y-2', className)} role="status">
      {(waiting > 0 || problem) && (
        <p className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          <CloudOff className="h-5 w-5 shrink-0" />
          <span>
            {waiting > 0 && `${waiting} catatan tersimpan di perangkat ini, menunggu dikirim. `}
            {problem}
          </span>
        </p>
      )}
      {failed.length > 0 && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5 shrink-0" /> Perlu dicek petugas: catatan ini ditolak server
          </p>
          <ul className="mt-1 divide-y divide-rose-100">
            {failed.map((o) => (
              <li key={o.id} className="flex items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1">
                  {formatDateIDShort(o.date)} {o.time} · {o.label} — <b>{o.error}</b>
                </span>
                <button onClick={() => void discardOp(o.id)} aria-label="Hapus dari daftar" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-rose-100">
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
