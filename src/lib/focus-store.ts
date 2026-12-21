import { create } from 'zustand'

/**
 * Cross-module focus signals (e.g. dashboard → "isi absensi kelas 6A").
 * Workspaces read these on mount, act, then clear.
 */
interface FocusState {
  classFocus: Partial<Record<string, number>>
  setClassFocus: (module: string, classId: number | null) => void
  takeClassFocus: (module: string) => number | null
  studentFocus: number | null
  setStudentFocus: (id: number | null) => void
  takeStudentFocus: () => number | null
}

export const useFocusStore = create<FocusState>((set, get) => ({
  classFocus: {},
  setClassFocus: (module, classId) =>
    set((s) => {
      const next = { ...s.classFocus }
      if (classId === null) delete next[module]
      else next[module] = classId
      return { classFocus: next }
    }),
  takeClassFocus: (module) => {
    const id = get().classFocus[module] ?? null
    if (id !== null) get().setClassFocus(module, null)
    return id
  },
  studentFocus: null,
  setStudentFocus: (id) => set({ studentFocus: id }),
  takeStudentFocus: () => {
    const id = get().studentFocus
    if (id !== null) set({ studentFocus: null })
    return id
  },
}))
