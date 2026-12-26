import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { MODULES, type ModuleKey } from '@/lib/modules'

export type AppView = 'home' | 'login' | 'app'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
  jabatan?: string | null
  phone?: string | null
  /** null = semua modul (akun penuh); array = daftar modul yang boleh dibuka */
  allowedModules?: string[] | null
  /** null = semua kelas; array = id kelas yang diampu (berlaku untuk role guru) */
  allowedClasses?: number[] | null
}

interface AuthUIState {
  view: AppView
  activeModule: ModuleKey
  user: AuthUser | null
  /** true once persisted state has been rehydrated (avoids flash) */
  hydrated: boolean
  /** modul pilihan pengguna untuk menu bawah (mobile) — maksimal 4 */
  mobileNav: ModuleKey[]
  /** sidebar desktop diciutkan jadi ikon saja */
  sidebarCollapsed: boolean
  toggleSidebar: () => void
  login: (user: AuthUser) => void
  logout: () => void
  openWorkspace: (moduleKey: ModuleKey) => void
  openLogin: () => void
  goHome: () => void
  updateUser: (patch: Partial<AuthUser>) => void
  setMobileNav: (keys: ModuleKey[]) => void
}

export const useAuthUI = create<AuthUIState>()(
  persist(
    (set) => ({
      view: 'home',
      activeModule: 'dashboard',
      user: null,
      hydrated: false,
      mobileNav: ['dashboard', 'students', 'attendance', 'grades'],
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      login: (user) => set({ user, view: 'app', activeModule: 'dashboard' }),
      logout: () => {
        void fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
        set({ user: null, view: 'home', activeModule: 'dashboard' })
      },
      openWorkspace: (moduleKey) => set({ view: 'app', activeModule: moduleKey }),
      openLogin: () => set({ view: 'login' }),
      goHome: () => set({ view: 'home', activeModule: 'dashboard' }),
      updateUser: (patch) =>
        set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
      setMobileNav: (keys) => {
        // simpan maksimal 4 modul unik yang sah
        const valid = [...new Set(keys)].filter((k) =>
          MODULES.some((m) => m.key === k)
        ).slice(0, 4) as ModuleKey[]
        set({ mobileNav: valid })
      },
    }),
    {
      name: 'lahseko-auth',
      partialize: (s) => ({
        view: s.view,
        activeModule: s.activeModule,
        user: s.user,
        mobileNav: s.mobileNav,
        sidebarCollapsed: s.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        // if session expired / no user, never resume into app view
        if (state && !state.user && state.view === 'app') state.view = 'home'
        useAuthUI.setState({ hydrated: true })
      },
    }
  )
)
