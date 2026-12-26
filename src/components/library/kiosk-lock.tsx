'use client'

import { useState, type FormEvent } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { apiPost } from '@/lib/api'
import { useKiosk } from '@/lib/library/kiosk-store'
import { createLock, matchesLock } from '@/lib/library/offline-lock'
import { clearSnapshot } from '@/lib/library/offline-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Minta sandi akun sebelum masuk atau keluar mode pengunjung */
export function KioskLock({ mode, open, onOpenChange }: { mode: 'masuk' | 'keluar'; open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Lock className="h-5 w-5 text-indigo-600" /> {mode === 'masuk' ? 'Masuk' : 'Keluar'} Mode Pengunjung
          </DialogTitle>
          <DialogDescription>Masukkan sandi akun yang sedang dipakai.</DialogDescription>
        </DialogHeader>
        {open && <PasswordForm mode={mode} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function PasswordForm({ mode, onDone }: { mode: 'masuk' | 'keluar'; onDone: () => void }) {
  const setActive = useKiosk((s) => s.setActive)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      try {
        await apiPost('/auth/verify-password', { password })
      } catch (err) {
        // TypeError = permintaan tidak sampai ke server (offline): cocokkan dengan sidik di perangkat
        const { lock } = useKiosk.getState()
        if (mode !== 'keluar' || !(err instanceof TypeError)) throw err
        if (!lock) throw new Error('Perlu internet untuk memeriksa sandi')
        if (!(await matchesLock(password, lock))) throw new Error('Sandi salah')
      }
      const lock = mode === 'masuk' ? await createLock(password).catch(() => null) : null
      onDone()
      // layar penuh bisa ditolak browser; mode pengunjung tetap jalan
      if (mode === 'masuk') void document.documentElement.requestFullscreen?.().catch(() => {})
      else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      setActive(mode === 'masuk', lock)
      if (mode === 'keluar') void clearSnapshot()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memeriksa sandi')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Input type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sandi akun" aria-label="Sandi akun" className="h-11 rounded-xl" />
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <Button type="submit" disabled={!password || busy} className="h-11 w-full gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Lanjutkan
      </Button>
    </form>
  )
}
