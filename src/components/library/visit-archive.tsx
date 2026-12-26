'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, qs } from '@/lib/api'
import { formatDateIDShort } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export interface ArchiveSummary {
  year: string
  visits: number
  people: number
}

interface Visit {
  id: number
  date: string
  time: string
  kind: string
  name: string
  detail: string | null
  count: number
  purpose: string | null
}

/** Kunjungan tahun-tahun sebelumnya, terisi otomatis saat ganti tahun pelajaran */
export function VisitArchive({ archives }: { archives: ArchiveSummary[] }) {
  const [picked, setPicked] = useState('')
  const [exporting, setExporting] = useState(false)
  const year = picked || archives[0]?.year || ''
  const summary = archives.find((a) => a.year === year)
  const q = useQuery({
    queryKey: ['library-visits', 'arsip', year],
    queryFn: () => apiGet<{ data: Visit[] }>(`/library/visits${qs({ year })}`),
    enabled: !!year,
  })
  const rows = q.data?.data ?? []

  async function exportExcel() {
    setExporting(true)
    try {
      const XLSX = await import('xlsx')
      const sheet = XLSX.utils.json_to_sheet(
        [...rows].reverse().map((v) => ({
          Tanggal: v.date,
          Jam: v.time,
          Jenis: v.kind === 'rombongan' ? 'Rombongan' : 'Perorangan',
          Nama: v.name,
          Keterangan: v.detail ?? '',
          'Jumlah Orang': v.count,
          Keperluan: v.purpose ?? '',
        }))
      )
      sheet['!cols'] = [12, 7, 12, 28, 20, 14, 20].map((wch) => ({ wch }))
      const book = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book, sheet, 'Kunjungan')
      XLSX.writeFile(book, `Arsip Kunjungan ${year.replace('/', '-')}.xlsx`)
    } catch {
      toast.error('Gagal membuat file Excel')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Archive className="h-4 w-4 text-indigo-600" /> Arsip kunjungan
      </p>
      {!archives.length ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Belum ada arsip. Kunjungan diarsipkan otomatis saat operator melanjutkan ke tahun pelajaran berikutnya.
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Select value={year} onValueChange={setPicked}>
              <SelectTrigger className="h-9 w-44 rounded-xl" aria-label="Tahun pelajaran"><SelectValue /></SelectTrigger>
              <SelectContent>
                {archives.map((a) => (
                  <SelectItem key={a.year} value={a.year}>TA {a.year}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-sm text-muted-foreground">
              {summary?.visits ?? 0} catatan · {summary?.people ?? 0} orang
            </span>
            <Button size="sm" variant="outline" disabled={!rows.length || exporting} onClick={exportExcel} className="ml-auto h-9 gap-1.5 rounded-xl">
              <Download className="h-4 w-4" /> Excel
            </Button>
          </div>
          {q.isLoading ? (
            <p className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-indigo-600" /></p>
          ) : q.isError ? (
            <p className="py-4 text-center text-sm text-rose-600">Gagal memuat arsip.</p>
          ) : (
            <ul className="mt-2 max-h-80 divide-y divide-border/60 overflow-y-auto">
              {rows.slice(0, 200).map((v) => (
                <li key={v.id} className="py-2 text-sm">
                  <p className="truncate font-medium text-slate-800">
                    {v.name}
                    {v.kind === 'rombongan' ? ` (${v.count} anak)` : ''}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[formatDateIDShort(v.date), v.time, v.detail, v.purpose].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
              {rows.length > 200 && (
                <li className="py-2 text-center text-xs text-muted-foreground">
                  Ditampilkan 200 terbaru. Unduh Excel untuk melihat semuanya.
                </li>
              )}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
