import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lock } from './offline-lock'

/** Mode pengunjung perpustakaan, disimpan agar muat ulang halaman tidak membukanya */
export const useKiosk = create<{ active: boolean; lock: Lock | null; setActive: (v: boolean, lock?: Lock | null) => void }>()(
  persist((set) => ({ active: false, lock: null, setActive: (active, lock = null) => set({ active, lock }) }), { name: 'lahseko-kiosk' })
)
