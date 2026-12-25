'use client'

import { useState } from 'react'
import { FileSpreadsheet, FileText, History, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiDelete, apiGet, apiPost } from '@/lib/api'
import { validate } from '@/lib/jadwal/engine'
import type { ScheduleDoc } from '@/lib/jadwal/types'
import { downloadSheets } from '@/lib/transfer/xlsx'
import { Button } from '@/components/ui/button'
import { inputClass, type StepProps } from './shared'
import { tables, type ViewType } from './view'

export interface Version {
  id: string
  name: string
  updatedAt: string
}

function ready(list: ReturnType<typeof tables>, valid: boolean) {
  if (!list.length) {
    toast.error('Belum ada jadwal untuk diekspor')
    return false
  }
  if (!valid && !confirm('Jadwal masih melanggar aturan atau belum lengkap. Tetap ekspor?')) return false
  return true
}

function exportFile(file: string, title: string, type: ViewType, valid: boolean, props: StepProps) {
  const list = tables(props.ctx, props.doc, props.info, type)
  if (!ready(list, valid)) return
  const used = new Set<string>()
  const sheets = list.map((t) => {
    const base = t.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'Jadwal'
    let sheet = base
    for (let i = 2; used.has(sheet); i++) sheet = `${base} ${i}`
    used.add(sheet)
    return { name: sheet, rows: [t.head, ...t.rows] }
  })
  downloadSheets(`${file}.xlsx`, sheets)
}

async function exportPdf(file: string, title: string, type: ViewType, valid: boolean, props: StepProps) {
  const list = tables(props.ctx, props.doc, props.info, type)
  if (!ready(list, valid)) return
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

/** Tombol ekspor jadwal jadi — di bilah atas modul jadwal */
export function ExportButtons(props: StepProps & { year: string; semester: string }) {
  const [type, setType] = useState<ViewType>('class')
  const { year, semester, ...rest } = props
  const file = `jadwal-${year.replace('/', '-')}-sem${semester}`
  const title = `Jadwal Pelajaran ${year} Semester ${semester}`
  const valid = validate(props.ctx, props.doc.placed, props.info.teachers).ok
  return (
    <div className="flex items-center gap-1.5">
      <select className={`${inputClass} h-9`} value={type} onChange={(e) => setType(e.target.value as ViewType)} aria-label="Isi ekspor">
        <option value="class">Semua kelas</option>
        <option value="teacher">Semua guru</option>
        <option value="room">Semua ruangan</option>
      </select>
      <Button size="sm" variant="outline" className="h-9 rounded-xl" onClick={() => exportFile(file, title, type, valid, rest)}>
        <FileSpreadsheet className="size-4" /> <span className="hidden sm:inline">Excel</span>
      </Button>
      <Button size="sm" variant="outline" className="h-9 rounded-xl" onClick={() => void exportPdf(file, title, type, valid, rest)}>
        <FileText className="size-4" /> <span className="hidden sm:inline">PDF</span>
      </Button>
    </div>
  )
}

/** Simpan & muat versi jadwal — dipakai di dalam dialog "Versi Jadwal" */
export function VersionsPanel({ doc, change, year, semester, versions, refresh }: StepProps & {
  year: string
  semester: string
  versions: Version[]
  refresh: () => Promise<unknown>
}) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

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

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Draf tersimpan otomatis. Simpan versi untuk menyimpan salinan jadwal {year} semester {semester} — misalnya sebelum mengubah susunan besar.
      </p>
      <div className="flex gap-2">
        <input
          className={`${inputClass} flex-1`}
          maxLength={60}
          placeholder="Nama versi, mis. Revisi 1"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button
          className="rounded-xl"
          disabled={busy || !name.trim()}
          onClick={() =>
            void act(async () => {
              await apiPost('/jadwal', { year, semester, name, doc })
              setName('')
              await refresh()
            }, 'Versi disimpan')
          }
        >
          <Save className="size-4" /> Simpan versi
        </Button>
      </div>
      {!versions.length && <p className="text-xs text-muted-foreground">Belum ada versi tersimpan.</p>}
      {versions.map((v) => (
        <div key={v.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2 text-sm">
          <History className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <b className="block truncate">{v.name}</b>
            <span className="text-xs text-muted-foreground">{new Date(v.updatedAt).toLocaleString('id-ID')}</span>
          </span>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            disabled={busy}
            onClick={() => {
              if (!confirm(`Muat "${v.name}"? Draf sekarang akan diganti.`)) return
              void act(async () => {
                const saved = await apiGet<{ doc: ScheduleDoc }>(`/jadwal?version=${v.id}`)
                change((d) => void Object.assign(d, saved.doc))
              }, 'Versi dimuat')
            }}
          >
            Muat
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Hapus versi"
            disabled={busy}
            onClick={() => {
              if (confirm(`Hapus versi "${v.name}"?`))
                void act(async () => {
                  await apiDelete(`/jadwal?version=${v.id}`)
                  await refresh()
                }, 'Versi dihapus')
            }}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  )
}
