'use client'

import { useState } from 'react'
import { Loader2, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, qs } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { ClassItem, PrintItem, ReportResponse } from './types'

type Scope = 'kelas' | 'pilih' | 'semua'

export function PrintDialog({
  open,
  onOpenChange,
  data,
  classes,
  onPrint,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  data: ReportResponse | undefined
  classes: ClassItem[]
  onPrint: (items: PrintItem[]) => void
}) {
  const [scope, setScope] = useState<Scope>('kelas')
  const [picked, setPicked] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const students = data?.students ?? []
  // pilihan dari kelas lain tidak ikut terbawa
  const chosen = students.filter((s) => picked.includes(s.id))
  const count = scope === 'kelas' ? students.length : scope === 'pilih' ? chosen.length : null

  const items = (d: ReportResponse, list = d.students): PrintItem[] =>
    list.map((student) => ({ key: `${d.classroom.name}-${student.id}`, student, data: d }))

  async function print() {
    if (!data) return
    let out: PrintItem[] = []
    if (scope === 'kelas') out = items(data)
    else if (scope === 'pilih') out = items(data, chosen)
    else {
      setBusy(true)
      const failed: string[] = []
      for (const c of classes) {
        try {
          const d = await apiGet<ReportResponse>(
            `/report-cards${qs({ classId: c.id, semester: data.semester, year: data.academicYear, period: data.period })}`
          )
          out.push(...items(d))
        } catch {
          failed.push(c.name)
        }
      }
      setBusy(false)
      if (failed.length) toast.warning(`Kelas ${failed.join(', ')} tidak ikut dicetak (tidak bisa diakses)`)
    }
    if (!out.length) return void toast.error('Tidak ada rapor untuk dicetak')
    onOpenChange(false)
    onPrint(out)
  }

  const options: { key: Scope; label: string }[] = [
    { key: 'kelas', label: `Satu kelas (${data?.classroom.name ?? '-'})` },
    { key: 'pilih', label: 'Murid tertentu' },
    { key: 'semua', label: 'Semua kelas' },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base">Cetak Rapor</DialogTitle>
          <DialogDescription>Tiap rapor mulai di halaman baru. Pilih “Simpan sebagai PDF” bila perlu berkas.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2" role="radiogroup" aria-label="Cakupan cetak">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={scope === o.key}
              onClick={() => setScope(o.key)}
              className={cn('rounded-xl border p-3 text-left text-sm font-semibold', scope === o.key ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-border')}
            >
              {o.label}
            </button>
          ))}
        </div>
        {scope === 'pilih' && (
          <div className="max-h-60 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
            {students.map((s) => (
              <label key={s.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                <Checkbox checked={picked.includes(s.id)} onCheckedChange={(v) => setPicked((p) => (v ? [...p, s.id] : p.filter((id) => id !== s.id)))} />
                {s.name}
              </label>
            ))}
          </div>
        )}
        <Button onClick={print} disabled={busy || !data || count === 0} className="h-10 rounded-xl bg-violet-600 text-white hover:bg-violet-700">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
          Cetak{count ? ` ${count} rapor` : ''}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
