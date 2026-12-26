'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, Download, Printer } from 'lucide-react'
import * as XLSX from 'xlsx'
import { apiGet } from '@/lib/api'
import { fmtScore } from '@/lib/grade-math'
import { EmptyState, TableSkeleton } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import type { ArchiveRow } from '@/lib/semester-close'

interface SheetInfo {
  id: number
  academicYear: string
  semester: string
  classId: number
  className: string
  subjectName: string
}
interface Sheet extends SheetInfo {
  tps: string[]
  rows: ArchiveRow[]
}

const select = 'h-10 w-full rounded-xl border border-border bg-background px-3 text-sm sm:w-auto'
const PRINT_CSS = `@media print {
  [data-slot="dialog-content"] { position: static !important; transform: none !important; translate: none !important; max-width: none !important; max-height: none !important; overflow: visible !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; animation: none !important; }
  body > :not([data-slot="dialog-content"]) { display: none !important; }
  body * { visibility: hidden !important; }
  #arsip-nilai, #arsip-nilai * { visibility: visible !important; }
  #arsip-nilai { position: absolute; left: 0; top: 0; width: 100%; overflow: visible !important; border: 0 !important; }
}`

/** Arsip Buku Daftar Nilai — hanya baca; terisi saat lanjut semester / tahun ajaran */
export function ArsipNilaiView() {
  const [period, setPeriod] = useState('')
  const [className, setClassName] = useState('')
  const [sheetId, setSheetId] = useState(0)

  const listQ = useQuery({ queryKey: ['grade-archive'], queryFn: () => apiGet<SheetInfo[]>('/grades/archive') })
  const list = listQ.data ?? []

  const periodOf = (s: SheetInfo) => `${s.academicYear}|${s.semester}`
  const periods = [...new Set(list.map(periodOf))]
  const activePeriod = periods.includes(period) ? period : periods[0] ?? ''
  const inPeriod = list.filter((s) => periodOf(s) === activePeriod)
  const classNames = [...new Set(inPeriod.map((s) => s.className))]
  const activeClass = classNames.includes(className) ? className : classNames[0] ?? ''
  const sheets = inPeriod.filter((s) => s.className === activeClass)
  const activeId = sheets.some((s) => s.id === sheetId) ? sheetId : sheets[0]?.id ?? 0

  const sheetQ = useQuery({
    queryKey: ['grade-archive', activeId],
    queryFn: () => apiGet<Sheet>(`/grades/archive?id=${activeId}`),
    enabled: activeId > 0,
  })
  const sheet = sheetQ.data

  if (listQ.isLoading) return <TableSkeleton rows={5} />
  if (listQ.isError) return <EmptyState icon={Archive} title="Gagal memuat arsip" desc="Periksa koneksi lalu buka ulang." />
  if (!list.length)
    return (
      <EmptyState
        icon={Archive}
        title="Arsip masih kosong"
        desc="Daftar nilai masuk ke sini saat operator menekan Lanjut ke Semester / Tahun Ajaran Berikutnya di Pengaturan."
      />
    )

  const header = sheet
    ? ['No', 'NIS', 'Nama Siswa', ...sheet.tps.map((_, i) => `TP ${i + 1}`), 'ASTS', 'ASAS', 'Rata TP', 'Nilai Akhir']
    : []
  const body = sheet
    ? sheet.rows.map((r, i) => [
        i + 1, r.nis, r.name, ...sheet.tps.map((_, k) => r.tp[k] ?? null), r.sts, r.sas,
        r.rata === null ? null : Math.round(r.rata * 10) / 10, r.final,
      ])
    : []
  const title = sheet
    ? `Daftar Nilai ${sheet.subjectName} — Kelas ${sheet.className} · Semester ${sheet.semester} · TA ${sheet.academicYear}`
    : ''

  function exportExcel() {
    if (!sheet) return
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[title], [], header, ...body]), 'Daftar Nilai')
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([['Kolom', 'Tujuan Pembelajaran'], ...sheet.tps.map((t, i) => [`TP ${i + 1}`, t])]),
      'Daftar TP'
    )
    const file = `arsip-nilai-${sheet.subjectName}-${sheet.className}-${sheet.academicYear}-smt${sheet.semester}`
    XLSX.writeFile(wb, `${file.replace(/[^A-Za-z0-9-]+/g, '-')}.xlsx`)
  }

  return (
    <div className="space-y-4">
      <style>{PRINT_CSS}</style>
      <div className="flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <select aria-label="Tahun ajaran dan semester" className={select} value={activePeriod} onChange={(e) => setPeriod(e.target.value)}>
          {periods.map((p) => {
            const [year, smt] = p.split('|')
            return <option key={p} value={p}>TA {year} · Semester {smt}</option>
          })}
        </select>
        <select aria-label="Kelas" className={select} value={activeClass} onChange={(e) => setClassName(e.target.value)}>
          {classNames.map((c) => <option key={c} value={c}>Kelas {c}</option>)}
        </select>
        <select aria-label="Mata pelajaran" className={select} value={activeId} onChange={(e) => setSheetId(Number(e.target.value))}>
          {sheets.map((s) => <option key={s.id} value={s.id}>{s.subjectName}</option>)}
        </select>
        <div className="flex gap-2 sm:ml-auto">
          <Button variant="outline" size="sm" className="h-10 gap-1.5 rounded-xl" disabled={!sheet} onClick={exportExcel}>
            <Download className="h-4 w-4" /> Excel
          </Button>
          <Button variant="outline" size="sm" className="h-10 gap-1.5 rounded-xl" disabled={!sheet} onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Cetak
          </Button>
        </div>
      </div>

      {sheetQ.isError ? (
        <EmptyState icon={Archive} title="Gagal memuat lembar nilai" desc="Coba pilih ulang." />
      ) : !sheet ? (
        <TableSkeleton rows={5} />
      ) : (
        <div id="arsip-nilai" className="overflow-x-auto rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-800">{title}</p>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {header.map((h, i) => (
                  <th key={h} title={sheet.tps[i - 3]} className="border border-border px-2 py-1.5 text-xs font-semibold text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, i) => (
                <tr key={sheet.rows[i].studentId}>
                  {row.map((v, k) => (
                    <td key={k} className={`border border-border px-2 py-1 ${k === 2 ? 'whitespace-nowrap text-left' : 'text-center tabular-nums'}`}>
                      {typeof v === 'number' && k > 2 ? fmtScore(v, 2) : v ?? '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
