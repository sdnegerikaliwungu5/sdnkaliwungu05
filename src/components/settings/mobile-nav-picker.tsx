'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Smartphone, Check, Save } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthUI } from '@/lib/auth-store'
import { accessibleModules, mobileNavForUser, type ModuleKey } from '@/lib/modules'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const MAX_ITEMS = 4

/**
 * Section Pengaturan — Menu Bawah (ponsel).
 * Pengguna memilih sendiri modul favorit yang muncul di bilah bawah (maks 4),
 * otomatis dibatasi ke modul yang boleh dibuka akunnya.
 */
export function MobileNavSection() {
  const { mobileNav, setMobileNav, user } = useAuthUI()
  const [picked, setPicked] = useState<ModuleKey[]>(mobileNav)

  useEffect(() => {
    setPicked(mobileNav)
  }, [mobileNav])

  const available = accessibleModules(user?.allowedModules)
  const dirty = JSON.stringify(picked) !== JSON.stringify(mobileNav)

  function toggle(key: ModuleKey) {
    setPicked((p) => {
      if (p.includes(key)) return p.filter((k) => k !== key)
      if (p.length >= MAX_ITEMS) return p
      return [...p, key]
    })
  }

  function handleSave() {
    if (!picked.length) {
      toast.error('Pilih minimal satu modul untuk menu bawah')
      return
    }
    setMobileNav(picked)
    toast.success('Menu bawah diperbarui', {
      description: 'Tersimpan di perangkat ini — langsung terlihat di ponsel.',
    })
  }

  const preview = mobileNavForUser(picked, user?.allowedModules)

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm"
    >
      <div className="flex items-center gap-2.5 border-b border-border/70 bg-muted/40 px-5 py-3.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700 shadow-sm">
          <Smartphone className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-800">Menu Bawah (Ponsel)</h2>
          <p className="text-xs text-muted-foreground">
            Pilih maksimal {MAX_ITEMS} modul favorit untuk bilah menu bawah — sesuai kebutuhan Anda
          </p>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {available.map((m) => {
            const idx = picked.indexOf(m.key)
            const checked = idx !== -1
            const disabled = !checked && picked.length >= MAX_ITEMS
            const Icon = m.icon
            return (
              <button
                key={m.key}
                onClick={() => toggle(m.key)}
                disabled={disabled}
                aria-pressed={checked}
                className={cn(
                  'relative flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all',
                  checked
                    ? 'border-brand-300 bg-brand-50 shadow-sm'
                    : 'border-border bg-background hover:bg-muted/60',
                  disabled && 'cursor-not-allowed opacity-40'
                )}
              >
                <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', m.chip)}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{m.name}</p>
                  {checked && (
                    <p className="text-[10px] font-semibold text-brand-700">posisi {idx + 1}</p>
                  )}
                </div>
                {checked && (
                  <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Pratinjau bilah bawah */}
        <div className="mt-4 rounded-2xl border border-border/70 bg-muted/30 p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Pratinjau bilah bawah
          </p>
          <div className="flex items-center justify-around rounded-xl border border-border bg-card px-2 py-1.5">
            {preview.map((key) => {
              const m = available.find((x) => x.key === key) ?? available[0]
              if (!m) return null
              const Icon = m.icon
              return (
                <span key={key} className="flex min-w-14 flex-col items-center gap-0.5 px-2 py-1 text-slate-500">
                  <span className="flex h-7 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-[10px] font-medium">{m.name.replace('Data ', '')}</span>
                </span>
              )
            })}
            <span className="flex min-w-14 flex-col items-center gap-0.5 px-2 py-1 text-slate-400">
              <span className="flex h-7 w-11 items-center justify-center">
                <span className="text-lg leading-none">⋯</span>
              </span>
              <span className="text-[10px] font-medium">Lainnya</span>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Preferensi pribadi — tersimpan di perangkat ini</p>
          <Button
            onClick={handleSave}
            disabled={!dirty}
            size="sm"
            className="h-9 gap-1.5 rounded-xl bg-slate-600 text-white shadow-lg shadow-slate-600/20 hover:bg-slate-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Simpan Menu Bawah
          </Button>
        </div>
      </div>
    </motion.section>
  )
}
