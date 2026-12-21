'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  LayoutList,
  UsersRound,
  GraduationCap,
  Upload,
  Download,
  BookUser,
  School,
  type LucideIcon,
} from 'lucide-react'
import { useFocusStore } from '@/lib/focus-store'
import { PageHeader } from '@/components/shared/page-header'
import { cn } from '@/lib/utils'
import type { BukuStudent } from '@/components/buku-induk/types'
import { RingkasanView } from '@/components/buku-induk/ringkasan'
import { DaftarView } from '@/components/buku-induk/daftar'
import { LulusView } from '@/components/buku-induk/lulus'
import { RombelView } from '@/components/buku-induk/rombel'
import { ImportView } from '@/components/buku-induk/import-view'
import { ExportView } from '@/components/buku-induk/export-view'
import { StudentDetailView } from '@/components/buku-induk/detail'
import { StudentFormDialog } from '@/components/buku-induk/student-form'

export type BukuTab = 'ringkasan' | 'daftar' | 'lulus' | 'rombel' | 'import' | 'export'

const TABS: { key: BukuTab; label: string; icon: LucideIcon }[] = [
  { key: 'ringkasan', label: 'Ringkasan', icon: LayoutList },
  { key: 'daftar', label: 'Data Siswa', icon: UsersRound },
  { key: 'lulus', label: 'Siswa Lulus', icon: GraduationCap },
  { key: 'rombel', label: 'Rombel / Kelas', icon: School },
  { key: 'import', label: 'Import Excel', icon: Upload },
  { key: 'export', label: 'Export', icon: Download },
]

/**
 * Modul Buku Induk — pengganti Data Siswa.
 * Tab: Ringkasan · Data Siswa · Siswa Lulus · Import · Export,
 * dengan halaman detail & form edit sebagai lapisan di atasnya.
 */
export function BukuIndukWorkspace() {
  const takeStudentFocus = useFocusStore((s) => s.takeStudentFocus)
  const [tab, setTab] = useState<BukuTab>('ringkasan')
  // sinyal palette focus dibaca satu kali saat mount (get-and-clear)
  const [detailId, setDetailId] = useState<number | null>(() => takeStudentFocus())
  const [detailFrom, setDetailFrom] = useState<BukuTab>('daftar')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<BukuStudent | null>(null)

  function openDetail(id: number) {
    setDetailFrom(tab)
    setDetailId(id)
  }

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(s: BukuStudent) {
    setEditing(s)
    setFormOpen(true)
  }

  return (
    <div>
      <PageHeader moduleKey="students" subtitle="Buku induk siswa — data lengkap, riwayat akademik, import & export" />

      {/* Tab nav */}
      {!detailId && (
        <nav aria-label="Bagian Buku Induk" className="mb-5 -mt-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TABS.map((t) => {
              const Icon = t.icon
              const active = tab === t.key
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all',
                    active
                      ? 'bg-brand-600 text-white shadow-md shadow-brand-600/25'
                      : 'border border-border bg-card text-slate-600 hover:bg-muted hover:text-slate-800'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              )
            })}
          </div>
        </nav>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={detailId ? `detail-${detailId}` : tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {detailId !== null ? (
            <StudentDetailView
              id={detailId}
              onBack={() => setDetailId(null)}
              onEdit={(s) => openEdit(s)}
            />
          ) : tab === 'ringkasan' ? (
            <RingkasanView
              onOpenStudents={() => setTab('daftar')}
              onOpenLulus={() => setTab('lulus')}
            />
          ) : tab === 'daftar' ? (
            <DaftarView
              onOpenDetail={openDetail}
              onOpenCreate={openCreate}
              onOpenEdit={openEdit}
              onOpenLulus={() => setTab('lulus')}
            />
          ) : tab === 'lulus' ? (
            <LulusView onOpenDetail={openDetail} onBackToDaftar={() => setTab('daftar')} />
          ) : tab === 'rombel' ? (
            <RombelView />
          ) : tab === 'import' ? (
            <ImportView />
          ) : (
            <ExportView />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Form tambah/edit/hapus — lapisan paling atas */}
      <StudentFormDialog
        open={formOpen}
        onOpenChange={(v) => !v && setFormOpen(false)}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onDeleted={() => {
          setFormOpen(false)
          setDetailId(null)
        }}
      />

      {/* a11y: ikon modul untuk pembaca layar */}
      <span className="sr-only">
        <BookUser className="h-0 w-0" aria-hidden /> Modul Buku Induk
      </span>
    </div>
  )
}
