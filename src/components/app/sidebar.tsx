'use client'

import Image from 'next/image'
import Link from 'next/link'
import { LogOut, ExternalLink, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useAuthUI } from '@/lib/auth-store'
import { MODULE_GROUPS, getModule, accessibleModules, type ModuleMeta } from '@/lib/modules'
import { getInitials, avatarColor } from '@/lib/format'
import { cn } from '@/lib/utils'

function NavItem({
  mod,
  active,
  onSelect,
  collapsed,
}: {
  mod: ModuleMeta
  active: boolean
  collapsed?: boolean
  onSelect?: () => void
}) {
  const Icon = mod.icon
  return (
    <button
      onClick={() => {
        useAuthUI.getState().openWorkspace(mod.key)
        onSelect?.()
      }}
      title={collapsed ? mod.name : undefined}
      aria-label={mod.name}
      className={cn(
        'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors',
        collapsed && 'justify-center px-0',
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
      {!collapsed && <span className="truncate">{mod.name}</span>}
    </button>
  )
}

/** Sidebar body — shared between desktop rail and mobile drawer */
export function SidebarContent({
  onNavigate,
  collapsed = false,
  onToggle,
}: {
  onNavigate?: () => void
  collapsed?: boolean
  /** hanya di desktop: tombol buka/tutup sidebar */
  onToggle?: () => void
}) {
  const { activeModule, user, logout, goHome } = useAuthUI()
  // hanya tampilkan modul yang boleh dibuka akun ini
  const modules = accessibleModules(user?.allowedModules)

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border',
          collapsed ? 'justify-center' : 'px-5'
        )}
      >
        {!collapsed && (
          <Image src="/logo.svg" alt="Lahseko" width={110} height={44} priority className="h-[22px] w-auto" />
        )}
        {onToggle && (
          <button
            onClick={onToggle}
            title={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            aria-label={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            aria-expanded={!collapsed}
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-slate-700',
              !collapsed && '-mr-2 ml-auto'
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
        )}
      </div>

      {/* Nav */}
      <nav
        className={cn('flex-1 overflow-y-auto py-4', collapsed ? 'space-y-2 px-2' : 'space-y-5 px-3')} style={{ scrollbarWidth: 'thin' }}>
        {MODULE_GROUPS.map((group) => {
          const items = modules.filter((m) => m.group === group.key)
          if (!items.length) return null
          return (
            <div key={group.key}>
              {collapsed ? (
                <div className="mx-2 mb-2 border-t border-border/70" />
              ) : (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((m) => (
                  <NavItem key={m.key} mod={m} active={activeModule === m.key} onSelect={onNavigate} collapsed={collapsed} />
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Bottom: links + user */}
      <div className={cn('shrink-0 border-t border-sidebar-border', collapsed ? 'p-2' : 'p-3')}>
        <Link
          href="/"
          onClick={goHome}
          title={collapsed ? 'Beranda Lahseko' : undefined}
          aria-label="Beranda Lahseko"
          className={cn(
            'mb-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-500 transition-colors hover:bg-muted/70 hover:text-slate-800',
            collapsed && 'justify-center px-0'
          )}
        >
          <ExternalLink className="h-4 w-4" />
          {!collapsed && 'Beranda Lahseko'}
        </Link>
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-xl bg-muted/50',
            collapsed ? 'flex-col py-2' : 'px-3 py-2.5'
          )}
        >
          <div
            title={collapsed ? user?.name : undefined}
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
              avatarColor(user?.name ?? 'L')
            )}
          >
            {getInitials(user?.name ?? 'Pengguna')}
          </div>
          <div className={cn('min-w-0 flex-1', collapsed && 'hidden')}>
            <p className="truncate text-sm font-semibold text-slate-800">{user?.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user?.jabatan ?? user?.role}</p>
          </div>
          <button
            onClick={logout}
            title="Keluar"
            aria-label="Keluar"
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
  const { sidebarCollapsed, toggleSidebar } = useAuthUI()
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:block',
        sidebarCollapsed ? 'w-[72px]' : 'w-[264px]'
      )}
    >
      <SidebarContent collapsed={sidebarCollapsed} onToggle={toggleSidebar} />
    </aside>
  )
}
