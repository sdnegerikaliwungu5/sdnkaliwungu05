'use client'

import { useState } from 'react'
import { ArrowDownAZ, Award, Eye, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatAverage } from '@/lib/peringkat'
import type { RaporStudent } from './types'

/** Rekap nilai akhir (hanya baca — angkanya berasal dari modul Nilai). */
export function RecapTable({
  students,
  ranks,
  averages,
  decisionLabel,
  onOpen,
}: {
  students: RaporStudent[]
  ranks: Map<number, number>
  averages: Map<number, number | null>
  /** label keputusan naik/lulus; null = kolomnya tidak ditampilkan */
  decisionLabel: ((result: string | null) => string) | null
  onOpen: (s: RaporStudent) => void
}) {
  const [byRank, setByRank] = useState(false)
  const subjects = [...new Set(students.flatMap((s) => s.subjects.map((x) => x.subject)))]
  const rows = byRank
    ? [...students].sort((a, b) => (ranks.get(a.id) ?? 999) - (ranks.get(b.id) ?? 999))
    : students
  const incomplete = students.some((s) => ranks.has(s.id) && s.subjects.some((x) => x.final === null))

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setByRank((v) => !v)}>
          {byRank ? <ArrowDownAZ className="h-4 w-4" /> : <Trophy className="h-4 w-4" />}
          {byRank ? 'Urutkan nama' : 'Urutkan peringkat'}
        </Button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-xs text-slate-600">
            <tr>
              <th className="sticky left-0 z-10 bg-muted px-3 py-3 text-left">Nama murid</th>
              {subjects.map((name) => (
                <th key={name} className="min-w-[88px] px-2 py-3 text-center font-semibold">{name}</th>
              ))}
              <th className="px-3 py-3 text-center">Rata-rata</th>
              <th className="px-3 py-3 text-center">Peringkat</th>
              {decisionLabel && <th className="px-3 py-3 text-center">Keputusan</th>}
              <th className="px-3 py-3 text-right">Rapor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((s) => {
              const rank = ranks.get(s.id)
              const avg = averages.get(s.id) ?? null
              return (
                <tr key={s.id}>
                  <td className="sticky left-0 z-10 max-w-[180px] bg-card px-3 py-2.5">
                    <p className="truncate font-semibold text-slate-800">{s.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{s.nis}</p>
                  </td>
                  {subjects.map((name) => (
                    <td key={name} className="px-2 py-2.5 text-center tabular-nums">
                      {s.subjects.find((x) => x.subject === name)?.final ?? '–'}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-center font-bold tabular-nums">{avg === null ? '–' : formatAverage(avg)}</td>
                  <td className="px-3 py-2.5 text-center">
                    {rank ? (
                      <span className={rank <= 3 ? 'inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-1 font-bold text-amber-800' : 'font-semibold'}>
                        {rank <= 3 && <Award className="h-3.5 w-3.5" />}
                        {rank}
                      </span>
                    ) : '–'}
                  </td>
                  {decisionLabel && <td className="px-3 py-2.5 text-center text-xs">{decisionLabel(s.decision.result)}</td>}
                  <td className="px-3 py-2.5 text-right">
                    <Button variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => onOpen(s)}>
                      <Eye className="h-3.5 w-3.5" /> Lihat
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Nilai diambil dari modul Nilai dan tidak bisa diubah di sini.
        {incomplete && ' Sebagian mapel belum dinilai, jadi peringkat masih bisa berubah.'}
      </p>
    </div>
  )
}
