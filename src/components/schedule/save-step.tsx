'use client'

import { useState } from 'react'
import { FileSpreadsheet, FileText, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { apiDelete, apiGet, apiPost } from '@/lib/api'
import { validate } from '@/lib/jadwal/engine'
import type { ScheduleDoc } from '@/lib/jadwal/types'
import { downloadSheets } from '@/lib/transfer/xlsx'
import { inputClass, Panel, type StepProps } from './shared'
import { tables, type ViewType } from './view'

export interface Version {
  id: string
  name: string
  updatedAt: string
}

export function SaveStep({ doc, info, ctx, change, year, semester, versions, refresh, editable }: StepProps & {
  year: string
  semester: string
  versions: Version[]
  refresh: () => Promise<unknown>
  editable: boolean
}) {
  const [name, setName] = useState('')
  const [type, setType] = useState<ViewType>('class')
  const [busy, setBusy] = useState(false)
  const file = `jadwal-${year.replace('/', '-')}-sem${semester}`
  const title = `Jadwal Pelajaran ${year} Semester ${semester}`
  const valid = validate(ctx, doc.placed, info.teachers).ok

  async function act(fn: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(done)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal')
    } finally {
      setBusy(false)
    }
  }

  function ready() {
    const list = tables(ctx, doc, info, type)
    if (!list.length) toast.error('Belum ada jadwal untuk diekspor')
    else if (!valid && !confirm('Jadwal masih melanggar aturan atau belum lengkap. Tetap ekspor?')) return []
    return list
  }

  function excel() {
    const used = new Set<string>()
    const sheets = ready().map((t) => {
      const base = t.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'Jadwal'
      let sheet = base
      for (let i = 2; used.has(sheet); i++) sheet = `${base} ${i}`
      used.add(sheet)
      return { name: sheet, rows: [t.head, ...t.rows] }
    })
    if (sheets.length) downloadSheets(`${file}.xlsx`, sheets)
  }

  async function pdf() {
    const list = ready()
    if (!list.length) return
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
    const out = new jsPDF({ orientation: 'landscape' })
    list.forEach((t, i) => {
      if (i) out.addPage()
      out.setFontSize(12)
      out.text(`${title} — ${t.name}`, 14, 12)
      autoTable(out, {
        head: [t.head], body: t.rows, startY: 16, theme: 'grid',
        styles: { fontSize: 7, cellPadding: 1.2, valign: 'middle' },
        headStyles: { fillColor: [13, 148, 136] },
      })
    })
    out.save(`${file}.pdf`)
  }

  return (
    <div className="space-y-4">
      <Panel title="Ekspor" hint={valid ? undefined : 'Perhatian: jadwal saat ini belum sah.'}>
        <div className="flex flex-wrap gap-2">
          <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as ViewType)} aria-label="Isi ekspor">
            <option value="class">Semua kelas</option>
            <option value="teacher">Semua guru</option>
            <option value="room">Semua ruangan</option>
          </select>
          <Button variant="outline" className="rounded-xl" onClick={excel}><FileSpreadsheet className="size-4" /> Excel</Button>
          <Button variant="outline" className="rounded-xl" onClick={() => void pdf()}><FileText className="size-4" /> PDF</Button>
        </div>
      </Panel>

      {editable && (
        <Panel title="Versi tersimpan" hint={`Draf tersimpan otomatis. Simpan versi untuk menyimpan salinan ${year} semester ${semester}.`}>
          <div className="flex gap-2">
            <input className={`${inputClass} flex-1`} maxLength={60} placeholder="Nama versi, mis. Revisi 1" value={name} onChange={(e) => setName(e.target.value)} />
            <Button className="rounded-xl" disabled={busy || !name.trim()}
              onClick={() => void act(async () => {
                await apiPost('/jadwal', { year, semester, name, doc })
                setName('')
                await refresh()
              }, 'Versi disimpan')}>
              <Save className="size-4" /> Simpan versi
            </Button>
          </div>
          {versions.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2 text-sm">
              <span className="flex-1">
                <b>{v.name}</b> <span className="text-muted-foreground">· {new Date(v.updatedAt).toLocaleString('id-ID')}</span>
              </span>
              <Button size="sm" variant="outline" className="rounded-xl" disabled={busy}
                onClick={() => {
                  if (!confirm(`Muat "${v.name}"? Draf sekarang akan diganti.`)) return
                  void act(async () => {
                    const saved = await apiGet<{ doc: ScheduleDoc }>(`/jadwal?version=${v.id}`)
                    change((d) => void Object.assign(d, saved.doc))
                  }, 'Versi dimuat')
                }}>
                Muat
              </Button>
              <Button size="icon" variant="ghost" aria-label="Hapus versi" disabled={busy}
                onClick={() => {
                  if (confirm(`Hapus versi "${v.name}"?`)) void act(async () => {
                    await apiDelete(`/jadwal?version=${v.id}`)
                    await refresh()
                  }, 'Versi dihapus')
                }}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </Panel>
      )}
    </div>
  )
}
