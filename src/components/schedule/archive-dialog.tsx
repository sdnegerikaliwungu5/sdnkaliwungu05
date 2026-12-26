'use client'

import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Save, Trash2, Upload, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { apiDelete, apiGet, apiPost } from '@/lib/api'
import { makeArchive, type Archive } from '@/lib/jadwal/archive'
import type { Doc } from '@/lib/jadwal/model'
import { inputClass, type Payload } from './shared'

interface Item {
  id: string
  savedAt: string
  archive: Archive
}

function download(archive: Archive) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(archive)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `arsip-jadwal-${archive.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export function ArchiveDialog({ open, onOpenChange, data, doc, onUse }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  data: Payload
  doc: Doc
  onUse: (archive: Archive) => void
}) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<{ action: 'use' | 'delete'; item: Item } | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const list = useQuery({ queryKey: ['jadwal-arsip'], queryFn: () => apiGet<Item[]>('/jadwal/arsip'), enabled: open })
  const suggestion = `${data.year} Semester ${data.semester}`

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      await list.refetch()
      toast.success(done)
      return true
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memproses arsip')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const archive = makeArchive(name.trim() || suggestion, data.year, data.semester, data, doc)
    if (await run(() => apiPost('/jadwal/arsip', archive), 'Jadwal disimpan ke arsip')) setName('')
  }

  async function importFile(picked: File | undefined) {
    if (!picked) return
    await run(async () => {
      if (picked.size > 1_000_000) throw new Error('Berkas terlalu besar untuk arsip jadwal')
      let parsed: unknown
      try {
        parsed = JSON.parse(await picked.text())
      } catch {
        throw new Error('Berkas bukan arsip jadwal yang sah')
      }
      await apiPost('/jadwal/arsip', parsed)
    }, 'Arsip diimpor')
    if (file.current) file.current.value = ''
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base">Arsip Jadwal Pelajaran</DialogTitle>
          <DialogDescription className="text-xs">Simpan jadwal sekarang, lalu pakai lagi kapan saja. Unduhan arsip bisa diimpor kembali.</DialogDescription>
        </DialogHeader>

        <form onSubmit={save} className="flex gap-2">
          <input className={`${inputClass} min-w-0 flex-1`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={suggestion} aria-label="Nama arsip" />
          <Button type="submit" disabled={busy} className="h-10 rounded-xl bg-teal-600 text-white hover:bg-teal-700">
            <Save className="size-4" /> Simpan
          </Button>
        </form>
        <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void importFile(e.target.files?.[0])} />
        <Button type="button" variant="outline" disabled={busy} className="rounded-xl" onClick={() => file.current?.click()}>
          <Upload className="size-4" /> Import arsip
        </Button>

        {list.error && <p className="text-sm text-rose-700">{list.error.message}</p>}
        {list.isLoading && <p className="text-sm text-muted-foreground">Memuat arsip…</p>}
        {list.data && !list.data.length && <p className="py-3 text-center text-sm text-muted-foreground">Belum ada arsip.</p>}
        <ul className="space-y-2">
          {list.data?.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3">
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-sm font-semibold">{item.archive.name}</p>
                <p className="text-xs text-muted-foreground">
                  TA {item.archive.year} · Smt {item.archive.semester} · {new Date(item.savedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                  {!item.archive.doc.placed.length && ' · hanya pengaturan'}
                </p>
              </div>
              <Button size="sm" variant="outline" className="rounded-lg" disabled={busy} onClick={() => setPending({ action: 'use', item })}>
                <Undo2 className="size-4" /> Gunakan
              </Button>
              <Button size="icon" variant="ghost" aria-label={`Unduh ${item.archive.name}`} onClick={() => download(item.archive)}>
                <Download className="size-4" />
              </Button>
              <Button size="icon" variant="ghost" aria-label={`Hapus ${item.archive.name}`} className="text-slate-400 hover:text-rose-600" onClick={() => setPending({ action: 'delete', item })}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>

        <ConfirmDialog
          open={!!pending}
          onOpenChange={(v) => !v && setPending(null)}
          title={pending?.action === 'use' ? `Gunakan arsip "${pending.item.archive.name}"?` : `Hapus arsip "${pending?.item.archive.name ?? ''}"?`}
          desc={pending?.action === 'use'
            ? 'Jadwal dan pengaturan yang sekarang akan diganti. Bila masih diperlukan, simpan dulu ke arsip.'
            : 'Arsip yang dihapus tidak bisa dikembalikan.'}
          confirmLabel={pending?.action === 'use' ? 'Gunakan' : 'Ya, hapus'}
          loading={busy}
          onConfirm={async () => {
            if (!pending) return
            const { action, item } = pending
            if (action === 'use') onUse(item.archive)
            else await run(() => apiDelete(`/jadwal/arsip?id=${encodeURIComponent(item.id)}`), 'Arsip dihapus')
            setPending(null)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
