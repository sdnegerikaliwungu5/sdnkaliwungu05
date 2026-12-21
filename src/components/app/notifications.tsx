'use client'

import { useQuery } from '@tanstack/react-query'
import { Bell, Megaphone } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuthUI } from '@/lib/auth-store'
import { apiGet } from '@/lib/api'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'

interface AnnouncementsResponse {
  data: {
    id: number
    title: string
    content: string
    priority: string
    author: string
    date: string
    pinned: boolean
  }[]
}

const priorityStyle: Record<string, string> = {
  penting: 'bg-rose-100 text-rose-700',
  info: 'bg-sky-100 text-sky-700',
  normal: 'bg-muted text-slate-600',
}

export function Notifications() {
  const { openWorkspace } = useAuthUI()
  const { data } = useQuery({
    queryKey: ['announcements', 'recent'],
    queryFn: () => apiGet<AnnouncementsResponse>('/announcements'),
  })

  const items = data?.data.slice(0, 5) ?? []
  const unread = items.length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-muted hover:text-slate-800"
          aria-label="Pengumuman terbaru"
        >
          <Bell className="h-[18px] w-[18px]" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
              {unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[340px] rounded-2xl p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-slate-800">Pengumuman terbaru</p>
          <span className="font-hand text-sm text-warm-deep -rotate-1">kabar sekolah~</span>
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {items.length === 0 && (
            <p className="px-3 py-8 text-center text-xs text-muted-foreground">
              Belum ada pengumuman
            </p>
          )}
          {items.map((a) => (
            <button
              key={a.id}
              onClick={() => openWorkspace('announcements')}
              className="w-full rounded-xl p-3 text-left transition-colors hover:bg-muted/70"
            >
              <div className="mb-1 flex items-center gap-2">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                    priorityStyle[a.priority] ?? priorityStyle.normal
                  )}
                >
                  {a.priority}
                </span>
                <span className="text-[11px] text-muted-foreground">{timeAgo(a.date)}</span>
              </div>
              <p className="line-clamp-1 text-sm font-medium text-slate-800">{a.title}</p>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {a.content}
              </p>
            </button>
          ))}
        </div>
        <button
          onClick={() => openWorkspace('announcements')}
          className="flex w-full items-center justify-center gap-1.5 border-t border-border px-4 py-2.5 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50"
        >
          <Megaphone className="h-3.5 w-3.5" />
          Lihat semua pengumuman
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
