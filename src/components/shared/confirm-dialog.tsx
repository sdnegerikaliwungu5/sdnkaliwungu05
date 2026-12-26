'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/** Standard destructive confirmation (delete, dll.) */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  desc,
  confirmLabel = 'Ya, hapus',
  loading,
  onConfirm,
  typeToConfirm,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  desc?: string
  confirmLabel?: string
  loading?: boolean
  onConfirm: () => void
  /** bila diisi, tombol konfirmasi baru aktif setelah kata ini diketik */
  typeToConfirm?: string
}) {
  const [typed, setTyped] = useState('')
  // kosongkan isian setiap dialog ditutup/dibuka
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    setTyped('')
  }
  const blocked = !!typeToConfirm && typed.trim().toUpperCase() !== typeToConfirm.toUpperCase()

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-sm rounded-2xl">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="text-base">{title}</AlertDialogTitle>
          {desc && <AlertDialogDescription>{desc}</AlertDialogDescription>}
        </AlertDialogHeader>
        {typeToConfirm && (
          <label className="block space-y-1.5 text-xs text-muted-foreground">
            <span>
              Ketik <b className="font-bold text-slate-800">{typeToConfirm}</b> untuk melanjutkan
            </span>
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !blocked && !loading) onConfirm()
              }}
              placeholder={typeToConfirm}
              autoComplete="off"
              className="h-10 rounded-xl"
            />
          </label>
        )}
        <AlertDialogFooter className="gap-2 sm:gap-0">
          <AlertDialogCancel className="mt-0 rounded-xl">Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={blocked}
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
            className={cn(
              'rounded-xl bg-destructive text-white hover:bg-destructive/90',
              loading && 'pointer-events-none opacity-60'
            )}
          >
            {loading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
