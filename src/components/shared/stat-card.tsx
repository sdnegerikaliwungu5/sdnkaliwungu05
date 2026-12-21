'use client'

import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface StatItem {
  label: string
  value: string | number
  sub?: string
  icon: LucideIcon
  /** tailwind chip classes, e.g. "bg-emerald-100 text-emerald-700" */
  chip?: string
  /** optional click behavior */
  onClick?: () => void
}

/** Row of summary stat cards — the standard pattern above module tables */
export function StatRow({
  items,
  className,
}: {
  items: StatItem[]
  className?: string
}) {
  return (
    <div className={cn('mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>
      {items.map((item, i) => (
        <StatCard key={item.label} item={item} index={i} />
      ))}
    </div>
  )
}

export function StatCard({ item, index }: { item: StatItem; index?: number }) {
  const Icon = item.icon
  const Wrapper = item.onClick ? motion.button : motion.div
  return (
    <Wrapper
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: (index ?? 0) * 0.05 }}
      onClick={item.onClick}
      className={
        item.onClick
          ? 'group flex items-center gap-3.5 rounded-2xl border border-border/70 bg-card p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'
          : 'flex items-center gap-3.5 rounded-2xl border border-border/70 bg-card p-4 shadow-sm'
      }
    >
      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm',
          item.chip ?? 'bg-brand-100 text-brand-700'
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">{item.label}</p>
        <p className="mt-0.5 truncate text-lg font-bold leading-tight text-slate-900 sm:text-xl">
          {item.value}
        </p>
        {item.sub && <p className="truncate text-[11px] text-muted-foreground">{item.sub}</p>}
      </div>
    </Wrapper>
  )
}
