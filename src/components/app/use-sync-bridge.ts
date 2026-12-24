'use client'

import { useEffect } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { useAuthUI } from '@/lib/auth-store'
import { drain, onSync, refreshCount, useSync } from '@/lib/sync'
import { applyJob, type Sheet } from '@/lib/sync-overlay'

/** Hubungkan antrean simpan dengan data di layar, koneksi, dan penutupan tab */
export function useSyncBridge(client: QueryClient) {
  const userId = useAuthUI((s) => s.user?.id)

  useEffect(() => {
    return onSync({
      queued(job) {
        // tampilkan isian baru seketika di data yang sudah dimuat
        for (const query of client.getQueryCache().getAll()) {
          const [name, a, b, c, d] = query.queryKey as string[]
          let sheet: Sheet | null = null
          if (name === 'grades') sheet = { kind: 'grades', subjectId: b, semester: c, year: d }
          if (name === 'attendance') sheet = { kind: 'attendance', date: a }
          if (sheet) client.setQueryData(query.queryKey, (old: unknown) => applyJob(old, job, sheet!))
        }
      },
      uploaded() {
        for (const key of ['grades', 'attendance', 'attendance-recap', 'report-cards', 'dashboard']) {
          client.invalidateQueries({ queryKey: [key] })
        }
      },
    })
  }, [client])

  // lanjutkan antrean yang tertinggal saat aplikasi dibuka / koneksi kembali
  useEffect(() => {
    const resume = () => {
      refreshCount()
      void drain()
    }
    resume()
    window.addEventListener('online', resume)
    window.addEventListener('storage', refreshCount)
    return () => {
      window.removeEventListener('online', resume)
      window.removeEventListener('storage', refreshCount)
    }
  }, [userId])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      const { queued, active } = useSync.getState()
      if (!queued && !active) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
}
