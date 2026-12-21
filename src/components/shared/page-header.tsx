'use client'

import { motion } from 'framer-motion'
import { getModule } from '@/lib/modules'
import { DoodleUnderline } from '@/components/ui/doodles'

/**
 * Consistent module page header used by every workspace inside the app shell.
 * Icon chip in module color + title (with hand-drawn underline) + subtitle + actions.
 */
export function PageHeader({
  moduleKey,
  title,
  subtitle,
  children,
}: {
  moduleKey: string
  title?: string
  subtitle?: string
  /** action buttons rendered on the right */
  children?: React.ReactNode
}) {
  const mod = getModule(moduleKey)
  const Icon = mod.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex items-start gap-3.5">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${mod.chip} shadow-sm`}>
          <Icon className="h-5.5 w-5.5" />
        </div>
        <div className="min-w-0">
          <div className="relative inline-block">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {title ?? mod.name}
            </h1>
            <div className="absolute -bottom-1.5 left-0">
              <DoodleUnderline color={mod.color} width="92px" />
            </div>
          </div>
          <p className="mt-2.5 text-sm text-muted-foreground">{subtitle ?? mod.desc}</p>
        </div>
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>
      )}
    </motion.div>
  )
}
