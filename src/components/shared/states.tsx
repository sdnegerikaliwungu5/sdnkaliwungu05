'use client'

import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Friendly, human empty state — used by every module */
export function EmptyState({
  icon: Icon,
  title,
  desc,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  desc?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center',
        className
      )}
    >
      <div className="relative mb-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50">
          <Icon className="h-7 w-7 text-brand-400" />
        </div>
        <svg
          className="absolute -right-3 -top-2 h-5 w-5 text-warm"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        </svg>
      </div>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {desc && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{desc}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Skeleton rows while a table loads */
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-4 border-b border-border bg-muted/50 px-5 py-3.5">
        <div className="h-3.5 w-16 animate-pulse rounded bg-muted" />
        <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
        <div className="h-3.5 w-32 animate-pulse rounded bg-muted" />
        <div className="ml-auto h-3.5 w-20 animate-pulse rounded bg-muted" />
      </div>
      <div className="divide-y divide-border/60">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4" style={{ opacity: 1 - i * 0.12 }}>
            <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
            <div className="h-3.5 w-36 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
            <div className="ml-auto h-3.5 w-24 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Full-module loading placeholder */
export function ModuleLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3.5">
        <div className="h-11 w-11 animate-pulse rounded-2xl bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-44 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-64 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-muted/70" />
        ))}
      </div>
      <TableSkeleton />
    </div>
  )
}
