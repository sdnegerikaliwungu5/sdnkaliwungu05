'use client'

import { useEffect } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { useAuthUI } from '@/lib/auth-store'
import { useKiosk } from '@/lib/library/kiosk-store'
import { loadOffline, syncNow, useOffline } from '@/lib/library/offline-store'

/**
 * Jaga sinkronisasi perpustakaan selama aplikasi terbuka: kirim antrean begitu online,
 * dan di mode pengunjung segarkan data tiap 2 menit.
 */
export function useLibrarySync(client: QueryClient) {
  const loggedIn = useAuthUI((s) => s.view === 'app' && !!s.user)
  const kiosk = useKiosk((s) => s.active)

  useEffect(() => {
    if (!loggedIn) return
    let ticks = 0
    const run = async (refresh: boolean) => {
      await loadOffline()
      const before = useOffline.getState().ops.filter((o) => !o.error).length
      if (!before && !refresh) return
      await syncNow(refresh)
      if (before && !kiosk) {
        for (const key of ['library-books', 'library-loans', 'library-visits', 'library-stats']) client.invalidateQueries({ queryKey: [key] })
      }
    }
    const wake = () => void run(kiosk)
    const offline = () => useOffline.setState({ online: false })
    wake()
    const timer = setInterval(() => void run(kiosk && ++ticks % 4 === 0), 30_000)
    window.addEventListener('online', wake)
    window.addEventListener('offline', offline)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', wake)
      window.removeEventListener('offline', offline)
    }
  }, [loggedIn, kiosk, client])
}
