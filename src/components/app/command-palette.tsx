'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Search, GraduationCap, LayoutGrid } from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { useAuthUI } from '@/lib/auth-store'
import { apiGet } from '@/lib/api'
import { accessibleModules, canAccessModule, getModule } from '@/lib/modules'
import { avatarColor, getInitials } from '@/lib/format'
import { cn } from '@/lib/utils'

interface StudentResult {
  data: { id: number; name: string; nis: string; classroom?: { name: string } }[]
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const { openWorkspace, user } = useAuthUI()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const router = useRouter()
  const canSearchStudents = canAccessModule(user?.allowedModules, 'students')

  // global ⌘K / Ctrl+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [open, onOpenChange])

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250)
    return () => clearTimeout(t)
  }, [q])

  const students = useQuery({
    queryKey: ['palette-students', debounced],
    queryFn: () => apiGet<StudentResult>(`/students?perPage=5&q=${encodeURIComponent(debounced)}`),
    enabled: open && canSearchStudents && debounced.trim().length >= 2,
  })

  function go(moduleKey: string) {
    openWorkspace(moduleKey as never)
    onOpenChange(false)
    setQ('')
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        value={q}
        onValueChange={setQ}
        placeholder="Cari modul, siswa, atau tindakan…"
      />
      <CommandList>
        <CommandEmpty>
          <span className="font-hand text-base text-slate-400">Hmm, tidak ketemu…</span>
        </CommandEmpty>

        <CommandGroup heading="Modul">
          {accessibleModules(user?.allowedModules).filter(
            (m) =>
              !q.trim() ||
              m.name.toLowerCase().includes(q.toLowerCase()) ||
              m.keywords.some((k) => k.includes(q.toLowerCase()))
          ).map((m) => {
            const Icon = m.icon
            return (
              <CommandItem key={m.key} value={`modul ${m.name} ${m.keywords.join(' ')}`} onSelect={() => go(m.key)}>
                <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', m.chip)}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-medium">{m.name}</span>
                <span className="ml-auto hidden text-xs text-muted-foreground sm:block">{m.desc}</span>
              </CommandItem>
            )
          })}
        </CommandGroup>

        {canSearchStudents && students.data && students.data.data.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Siswa">
              {students.data.data.map((s) => (
                <CommandItem
                  key={s.id}
                  value={`siswa ${s.name} ${s.nis}`}
                  onSelect={() => go('students')}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white',
                      avatarColor(s.name)
                    )}
                  >
                    {getInitials(s.name)}
                  </span>
                  <span className="font-medium">{s.name}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">
                    {s.classroom?.name ?? ''} · {s.nis}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>

      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <LayoutGrid className="h-3 w-3" /> Navigasi cepat Lahseko
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border bg-muted px-1 font-mono">esc</kbd> untuk menutup
        </span>
      </div>
    </CommandDialog>
  )
}
