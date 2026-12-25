'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, qs } from '@/lib/api'
import { ENTITIES, type EntityKey, type ImportResult, type Row } from '@/lib/transfer/spec'
import { downloadSheets, readRows, toTable } from '@/lib/transfer/xlsx'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Tombol Ekspor & Impor Excel untuk satu jenis data */
export function DataTransfer({
  entity,
  label,
  params,
  onExport,
}: {
  entity: EntityKey
  /** pembeda bila satu halaman punya lebih dari satu data */
  label?: string
  params?: Record<string, string>
  /** ekspor khusus (mis. rekap rapor) menggantikan ekspor bawaan */
  onExport?: () => void
}) {
  const spec = ENTITIES[entity]
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{ rows: Row[]; result: ImportResult; file: string } | null>(null)
  const url = `/transfer/${entity}${qs(params ?? {})}`
  const suffix = label ? ` ${label}` : ''

  async function run(task: () => Promise<void>) {
    setBusy(true)
    try {
      await task()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memproses berkas')
    } finally {
      setBusy(false)
    }
  }

  const exportData = () =>
    run(async () => {
      if (onExport) return onExport()
      const { rows } = await apiGet<{ rows: Record<string, unknown>[] }>(url)
      downloadSheets(`${entity}.xlsx`, [{ name: spec.label, rows: toTable(spec.columns, rows) }])
      toast.success(rows.length ? `${rows.length} baris diekspor` : 'Data masih kosong, berkas berisi judul kolom saja')
    })

  const template = () =>
    downloadSheets(`template-${entity}.xlsx`, [
      { name: spec.label, rows: toTable(spec.columns, []) },
      { name: 'Contoh', rows: toTable(spec.columns, [Object.fromEntries(spec.columns.map((c) => [c.key, c.example]))]) },
    ])

  const choose = (file: File) =>
    run(async () => {
      setPreview(null)
      const rows = await readRows(file, spec.columns)
      const result = await apiPost<ImportResult>(url, { rows, dryRun: true })
      setPreview({ rows, result, file: file.name })
    })

  const confirm = () =>
    run(async () => {
      if (!preview) return
      const r = await apiPost<ImportResult>(url, { rows: preview.rows })
      toast.success(`Impor selesai: ${r.added} ditambah, ${r.updated} diperbarui`)
      await queryClient.invalidateQueries()
      setOpen(false)
      setPreview(null)
    })

  const cls = 'h-9 gap-1.5 rounded-xl border-border bg-card text-slate-600 hover:bg-muted'
  return (
    <>
      <Button variant="outline" size="sm" className={cls} onClick={exportData} disabled={busy} title={`Ekspor ${spec.label}`}>
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">Ekspor{suffix}</span>
      </Button>
      <Button variant="outline" size="sm" className={cls} onClick={() => setOpen(true)} title={`Impor ${spec.label}`}>
        <Upload className="h-4 w-4" />
        <span className="hidden sm:inline">Impor{suffix}</span>
      </Button>
      <Dialog open={open} onOpenChange={(v) => (setOpen(v), v || setPreview(null))}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Impor {spec.label}</DialogTitle>
            <DialogDescription className="text-xs">{spec.rule} Impor tidak pernah menghapus data.</DialogDescription>
          </DialogHeader>
          <Button variant="outline" size="sm" onClick={template} className="rounded-xl">
            Unduh template
          </Button>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            aria-label="Berkas impor"
            disabled={busy}
            className="text-sm"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) choose(file)
            }}
          />
          {busy && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
          {preview && (
            <div className="space-y-2 text-sm">
              <p className="font-semibold">{preview.file}</p>
              <p>
                {preview.result.added} akan ditambah, {preview.result.updated} diperbarui, {preview.result.skipped} sama/dilewati,{' '}
                {preview.result.errors.length} bermasalah.
              </p>
              {preview.result.errors.length > 0 && (
                <ul className="max-h-40 overflow-y-auto rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
                  {preview.result.errors.slice(0, 50).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <Button
                onClick={confirm}
                disabled={busy || !(preview.result.added + preview.result.updated)}
                className="w-full rounded-xl"
              >
                Simpan {preview.result.added + preview.result.updated} baris
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
