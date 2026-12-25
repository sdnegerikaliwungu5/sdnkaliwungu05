import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Mode pengunjung perpustakaan, disimpan agar muat ulang halaman tidak membukanya */
export const useKiosk = create<{ active: boolean; setActive: (v: boolean) => void }>()(
  persist((set) => ({ active: false, setActive: (active) => set({ active }) }), { name: 'lahseko-kiosk' })
)
