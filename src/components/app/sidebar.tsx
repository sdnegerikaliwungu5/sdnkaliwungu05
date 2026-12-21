'use client'

import Image from 'next/image'
import Link from 'next/link'
import { LogOut, ExternalLink } from 'lucide-react'
import { useAuthUI } from '@/lib/auth-store'
import { MODULE_GROUPS, getModule, accessibleModules, type ModuleMeta } from '@/lib/modules'
import { getInitials, avatarColor } from '@/lib/format'
import { cn } from '@/lib/utils'

function NavItem({
  mod,
  active,
  onSelect,
}: {
  mod: ModuleMeta
  active: boolean
  onSelect?: () => void
}) {
  const Icon = mod.icon
  return (
    <button
      onClick={() => {
        useAuthUI.getState().openWorkspace(mod.key)
        onSelect?.()
      }}
      className={cn(
        'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors',
        active
          ? 'bg-brand-50 font-semibold text-brand-700'
          : 'text-slate-600 hover:bg-muted/70 hover:text-slate-900'
      )}
    >
      {active && (
        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-brand-500" />
      )}
      <span
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
          active ? 'bg-white text-brand-600 shadow-sm' : cn(mod.chip, 'opacity-80 group-hover:opacity-100')
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="truncate">{mod.name}</span>
    </button>
  )
}

/** Sidebar body — shared between desktop rail and mobile drawer */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { activeModule, user, logout, goHome } = useAuthUI()
  // hanya tampilkan modul yang boleh dibuka akun ini
  const modules = accessibleModules(user?.allowedModules)

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-5">
        <Image src="/logo.svg" alt="Lahseko" width={110} height={44} priority className="h-[22px] w-auto" />
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" style={{ scrollbarWidth: 'thin' }}>
        {MODULE_GROUPS.map((group) => {
          const items = modules.filter((m) => m.group === group.key)
          if (!items.length) return null
          return (
            <div key={group.key}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {items.map((m) => (
                  <NavItem key={m.key} mod={m} active={activeModule === m.key} onSelect={onNavigate} />
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Bottom: links + user */}
      <div className="shrink-0 border-t border-sidebar-border p-3">
        <Link
          href="/"
          onClick={goHome}
          className="mb-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-500 transition-colors hover:bg-muted/70 hover:text-slate-800"
        >
          <ExternalLink className="h-4 w-4" />
          Beranda Lahseko
        </Link>
        <div className="flex items-center gap-2.5 rounded-xl bg-muted/50 px-3 py-2.5">
          <div
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
              avatarColor(user?.name ?? 'L')
            )}
          >
            {getInitials(user?.name ?? 'Pengguna')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800">{user?.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user?.jabatan ?? user?.role}</p>
          </div>
          <button
            onClick={logout}
            title="Keluar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

/** Desktop fixed sidebar rail */
export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-sidebar-border bg-sidebar lg:block">
      <SidebarContent />
    </aside>
  )
}
