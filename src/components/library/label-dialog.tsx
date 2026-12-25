'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Loader2, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet } from '@/lib/api'
import { buildLabelPdf, type BookLabel } from '@/lib/library/label-pdf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export interface LabelBook {
  id: number
  code: string
  title: string
  author: string
  category: string
  copies: number
}

/** books = buku yang akan dicetak labelnya; null = tertutup */
export function LabelDialog({ books, onClose }: { books: LabelBook[] | null; onClose: () => void }) {
  return (
    <Dialog open={!!books} onOpenChange={(v) => !v && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <QrCode className="h-5 w-5 text-indigo-600" /> Cetak Label QR
          </DialogTitle>
        </DialogHeader>
        {books && <LabelForm books={books} />}
      </DialogContent>
    </Dialog>
  )
}

function LabelForm({ books }: { books: LabelBook[] }) {
  const single = books.length === 1
  const [skipped, setSkipped] = useState<number[]>([])
  const [from, setFrom] = useState('1')
  const [to, setTo] = useState(String(books[0]?.copies ?? 1))
  const [busy, setBusy] = useState(false)
  const settingsQ = useQuery({ queryKey: ['school'], queryFn: () => apiGet<{ name?: string } | null>('/settings') })

  const labels: BookLabel[] = books
    .filter((b) => !skipped.includes(b.id))
    .flatMap((b) => {
      const first = single ? Math.max(1, Number(from) || 1) : 1
      const last = single ? Math.min(b.copies, Number(to) || b.copies) : b.copies
      return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => ({ code: b.code, title: b.title, author: b.author, category: b.category, copyNo: first + i }))
    })

  async function download() {
    setBusy(true)
    try {
      const school = settingsQ.data?.name ?? 'Perpustakaan Sekolah'
      const doc = await buildLabelPdf(labels, school)
      doc.save(single ? `Label QR ${books[0].code}.pdf` : 'Label QR Perpustakaan.pdf')
    } catch (e) {
      console.error(e)
      toast.error('Gagal membuat label QR')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {single ? (
        <>
          <p className="text-sm font-semibold text-slate-800">{books[0].title}</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Dari eksemplar</Label>
              <Input type="number" min={1} max={books[0].copies} value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Sampai eksemplar</Label>
              <Input type="number" min={1} max={books[0].copies} value={to} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-xl" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setSkipped([])}>Pilih semua</Button>
            <Button size="sm" variant="outline" onClick={() => setSkipped(books.map((b) => b.id))}>Kosongkan</Button>
          </div>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-border/70 p-1">
            {books.map((b) => (
              <label key={b.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-indigo-600"
                  checked={!skipped.includes(b.id)}
                  onChange={(e) => setSkipped((s) => (e.target.checked ? s.filter((id) => id !== b.id) : [...s, b.id]))}
                />
                <span className="min-w-0 flex-1 truncate">{b.title}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{b.code} × {b.copies}</span>
              </label>
            ))}
          </div>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        {labels.length} label, {Math.ceil(labels.length / 21)} halaman A4. Cetak dengan skala 100% (ukuran asli), bisa di
        kertas stiker, lalu gunting dan tempel di buku.
      </p>
      <Button onClick={download} disabled={busy || !labels.length || settingsQ.isLoading} className="h-11 w-full gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        Unduh PDF Label
      </Button>
    </div>
  )
}
