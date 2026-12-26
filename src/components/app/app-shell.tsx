'use client'

import { SyncIndicator } from '@/components/app/sync-indicator'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { Menu, Search, LogOut, Heart, MoreHorizontal } from 'lucide-react'
import { useAuthUI } from '@/lib/auth-store'
import { apiGet } from '@/lib/api'
import {
  getModule,
  mobileNavForUser,
  canAccessModule,
  firstAccessibleModule,
  type ModuleKey,
} from '@/lib/modules'
import { getInitials, avatarColor } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sidebar, SidebarContent } from '@/components/app/sidebar'
import { CommandPalette } from '@/components/app/command-palette'
import { Notifications } from '@/components/app/notifications'
import { DashboardWorkspace } from '@/components/workspace/dashboard-workspace'
import { BukuIndukWorkspace } from '@/components/buku-induk/buku-induk-workspace'
import { AttendanceWorkspace } from '@/components/workspace/attendance-workspace'
import { GradesWorkspace } from '@/components/workspace/grades-workspace'
import { ReportCardsWorkspace } from '@/components/workspace/report-cards-workspace'
import { TeachersWorkspace } from '@/components/workspace/teachers-workspace'
import { FinanceWorkspace } from '@/components/workspace/finance-workspace'
import { SavingsWorkspace } from '@/components/workspace/savings-workspace'
import { LibraryWorkspace } from '@/components/workspace/library-workspace'
import { InventoryWorkspace } from '@/components/workspace/inventory-workspace'
import { LettersWorkspace } from '@/components/workspace/letters-workspace'
import { PpdbWorkspace } from '@/components/workspace/ppdb-workspace'
import { AnnouncementsWorkspace } from '@/components/workspace/announcements-workspace'
import { ScheduleWorkspace } from '@/components/workspace/schedule-workspace'
import { SettingsWorkspace } from '@/components/workspace/settings-workspace'

const WORKSPACES: Record<ModuleKey, React.ComponentType> = {
  dashboard: DashboardWorkspace,
  students: BukuIndukWorkspace,
  attendance: AttendanceWorkspace,
  grades: GradesWorkspace,
  'report-cards': ReportCardsWorkspace,
  teachers: TeachersWorkspace,
  finance: FinanceWorkspace,
  savings: SavingsWorkspace,
  library: LibraryWorkspace,
  inventory: InventoryWorkspace,
  letters: LettersWorkspace,
  ppdb: PpdbWorkspace,
  announcements: AnnouncementsWorkspace,
  schedule: ScheduleWorkspace,
  settings: SettingsWorkspace,
}

interface SchoolInfo {
  name: string
  academicYear: string
  semester: string
}

export function AppShell() {
  const { activeModule, user, logout, mobileNav, sidebarCollapsed } = useAuthUI()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const mod = getModule(activeModule)
  const Workspace = WORKSPACES[activeModule] ?? DashboardWorkspace
  const ModIcon = mod.icon

  const school = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolInfo>('/settings'),
  })

  // scroll to top on module switch
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [activeModule])

  // jaga hak akses: modul aktif yang tidak boleh dibuka → alihkan ke modul sah pertama
  useEffect(() => {
    if (user && !canAccessModule(user.allowedModules, activeModule)) {
      useAuthUI.setState({ activeModule: firstAccessibleModule(user.allowedModules).key })
    }
  }, [user, activeModule])

  const bottomNavKeys = mobileNavForUser(mobileNav, user?.allowedModules)

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />

      {/* Mobile drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-[280px] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Menu Lahseko</SheetTitle>
          </SheetHeader>
          <SidebarContent onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-200',
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[264px]'
        )}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-border/80 bg-card/85 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-3 sm:gap-3 sm:px-5">
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-muted lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Current module */}
            <div className="flex min-w-0 items-center gap-2.5">
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl shadow-sm', mod.chip)}>
                <ModIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-slate-800">{mod.name}</p>
                <p className="hidden truncate text-[11px] leading-tight text-muted-foreground sm:block">
                  {school.data?.name ?? 'Sekolah'} · TA {school.data?.academicYear ?? ''} Smt{' '}
                  {school.data?.semester ?? ''}
                </p>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
              {/* Search trigger */}
              <button
                onClick={() => setPaletteOpen(true)}
                className="hidden h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm text-muted-foreground transition-all hover:border-brand-300 hover:shadow-sm md:flex"
              >
                <Search className="h-4 w-4" />
                <span>Cari modul, siswa…</span>
                <kbd className="ml-3 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                  Ctrl K
                </kbd>
              </button>
              <button
                onClick={() => setPaletteOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-muted md:hidden"
                aria-label="Cari"
              >
                <Search className="h-[18px] w-[18px]" />
              </button>

              <SyncIndicator />

              <Notifications />

              {/* User menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={cn(
                      'ml-0.5 flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ring-2 ring-white',
                      avatarColor(user?.name ?? 'L')
                    )}
                    aria-label="Menu pengguna"
                  >
                    {getInitials(user?.name ?? 'L')}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-2xl">
                  <DropdownMenuLabel>
                    <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
                    <p className="text-xs font-normal text-muted-foreground">{user?.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => useAuthUI.getState().openWorkspace('settings')}
                    className="cursor-pointer rounded-lg"
                  >
                    Profil & Pengaturan
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={logout}
                    className="cursor-pointer rounded-lg text-rose-600 focus:text-rose-700"
                  >
                    <LogOut className="h-4 w-4" />
                    Keluar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-3 pb-28 pt-5 sm:px-5 sm:pt-6 lg:px-8 lg:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <Workspace />
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="mt-auto hidden border-t border-border/70 bg-card/60 lg:block">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between px-8 py-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Image src="/logo.svg" alt="Lahseko" width={70} height={28} className="h-3.5 w-auto opacity-80" />
              <span className="opacity-0">.</span> · dibuat dengan
              <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
              untuk sekolah Indonesia
            </span>
            <span>
              {school.data?.name} · TA {school.data?.academicYear} Semester {school.data?.semester}
            </span>
          </div>
        </footer>
      </div>

      {/* Mobile bottom nav — dapat dikustomisasi di Pengaturan */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur-lg lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1.5">
          {bottomNavKeys.map((key) => {
            const m = getModule(key)
            const Icon = m.icon
            const active = activeModule === key
            return (
              <button
                key={key}
                onClick={() => useAuthUI.getState().openWorkspace(key)}
                className={cn(
                  'flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 transition-colors',
                  active ? 'text-brand-700' : 'text-slate-400 hover:text-slate-600'
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                    active && 'bg-brand-50'
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className={cn('text-[10px]', active && 'font-semibold')}>{m.name.replace('Data ', '')}</span>
              </button>
            )
          })}
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-slate-400 transition-colors hover:text-slate-600"
          >
            <span className="flex h-7 w-11 items-center justify-center rounded-full">
              <MoreHorizontal className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[10px]">Lainnya</span>
          </button>
        </div>
      </nav>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}
