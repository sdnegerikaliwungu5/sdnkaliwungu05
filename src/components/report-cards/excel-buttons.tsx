'use client'

import { Download, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadSheets, readGrid } from '@/lib/transfer/xlsx'
import type { Sheet } from '@/lib/rapor-excel'

/** Unduh format (sudah berisi daftar murid & isian saat ini) dan impor berkasnya. */
export function ExcelButtons({
  filename,
  sheet,
  guide,
  onRows,
}: {
  filename: string
  sheet: () => Sheet
  guide: string[]
  onRows: (grid: unknown[][]) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" className="rounded-xl"
        onClick={() => downloadSheets(filename, [{ name: 'Isian', rows: sheet() }, { name: 'Petunjuk', rows: [['Petunjuk pengisian'], ...guide.map((g) => [g])] }]).catch(() => toast.error('Format gagal dibuat, coba lagi'))}>
        <Download className="h-4 w-4" /> Unduh format
      </Button>
      <Button variant="outline" size="sm" asChild className="rounded-xl">
        <label className="cursor-pointer">
          <Upload className="h-4 w-4" /> Impor
          <input type="file" accept=".xlsx,.xls,.csv" className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                onRows(await readGrid(file))
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Berkas tidak bisa dibaca')
              }
            }} />
        </label>
      </Button>
    </div>
  )
}
