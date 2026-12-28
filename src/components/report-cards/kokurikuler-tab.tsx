'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, qs } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { DIMENSIONS, LEVELS, describeKokurikuler } from '@/lib/rapor-ekstra'
import { kokurikulerSheet, parseKokurikuler } from '@/lib/rapor-excel'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ExcelButtons } from './excel-buttons'
import type { PeriodProps } from './types'

interface Response {
  kegiatan: { id: number; name: string; dimensions: string[] }[]
  students: { id: number; nis: string; name: string; capaian: Record<string, number>; manual: string | null }[]
}

interface Draft {
  capaian: Record<string, number>
  deskripsi?: string
}

const short = (key: string) => (key === 'iman' ? 'Keimanan & Ketakwaan' : DIMENSIONS.find((d) => d.key === key)!.label)
const selectCls = 'h-9 w-full min-w-[104px] rounded-lg border border-border bg-background px-2 text-xs'

export function KokurikulerTab({ classId, className, semester, year }: PeriodProps) {
  const queryClient = useQueryClient()
  const isGuru = useAuthUI((s) => s.user?.role) === 'guru'
  const key = ['kokurikuler', classId, year, semester]
  const q = useQuery({
    queryKey: key,
    queryFn: () => apiGet<Response>(`/report-cards/kokurikuler${qs({ classId, year, semester })}`),
    enabled: !!classId,
  })
  const [activeId, setActiveId] = useState<number | null>(null)
  const [form, setForm] = useState<{ id?: number; name: string; dimensions: string[]; semua?: boolean } | null>(null)
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})

  const kegiatan = q.data?.kegiatan ?? []
  const students = q.data?.students ?? []
  const active = kegiatan.find((k) => k.id === activeId) ?? kegiatan[0]
  const dirty = Object.keys(drafts).length

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key })
    void queryClient.invalidateQueries({ queryKey: ['report-cards'] })
  }
  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/report-cards/kokurikuler', { classId: Number(classId), year, semester, ...body }),
    onSuccess: (_r, body) => {
      if (body.action === 'banyak') setDrafts({})
      if (body.action === 'kegiatan') setForm(null)
      toast.success(body.action === 'hapus' ? 'Kegiatan dihapus' : 'Tersimpan')
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const level = (id: number, k: number, dim: string) =>
    drafts[id]?.capaian[`${k}:${dim}`] ?? students.find((s) => s.id === id)?.capaian[`${k}:${dim}`] ?? 0

  function edit(updates: [number, Partial<Draft>][]) {
    setDrafts((prev) => {
      const next = { ...prev }
      for (const [id, patch] of updates) {
        next[id] = { ...next[id], ...patch, capaian: { ...next[id]?.capaian, ...patch.capaian } }
      }
      return next
    })
  }

  const auto = (s: Response['students'][number]) =>
    describeKokurikuler(s.name, kegiatan.flatMap((k) =>
      k.dimensions.map((dimension) => ({ kegiatan: k.name, dimension, level: level(s.id, k.id, dimension) }))
    ))

  if (q.isPending) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
  if (q.isError) return <p className="text-sm text-rose-600">{(q.error as Error).message}</p>

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-sm font-bold">Kegiatan kokurikuler kelas {className}</h3>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setForm({ name: '', dimensions: [] })}>
            <Plus className="h-4 w-4" /> Tambah kegiatan
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {kegiatan.map((k) => (
            <Button key={k.id} size="sm" variant="outline" onClick={() => setActiveId(k.id)}
              className={cn('rounded-xl', active?.id === k.id && 'border-violet-500 bg-violet-50 text-violet-800')}>
              {k.name}
            </Button>
          ))}
          {!kegiatan.length && !form && <p className="text-xs text-muted-foreground">Belum ada kegiatan. Tambahkan dulu, lalu isi capaian murid.</p>}
          {active && !form && (
            <>
              <Button size="sm" variant="ghost" aria-label="Ubah kegiatan" onClick={() => setForm({ ...active })}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" aria-label="Hapus kegiatan"
                onClick={() => confirm(`Hapus "${active.name}" beserta capaian muridnya?`) && send.mutate({ action: 'hapus', id: active.id })}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </>
          )}
        </div>
        {form && (
          <div className="space-y-3 rounded-xl bg-muted/50 p-3">
            <Input placeholder="Nama kegiatan, cth. Pasar Karya" value={form.name} maxLength={100}
              onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-xl bg-background" />
            <p className="text-xs font-semibold">Dimensi profil lulusan yang dinilai</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {DIMENSIONS.map((d) => (
                <label key={d.key} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={form.dimensions.includes(d.key)}
                    onCheckedChange={(v) => setForm({ ...form, dimensions: v ? [...form.dimensions, d.key] : form.dimensions.filter((x) => x !== d.key) })} />
                  {d.label}
                </label>
              ))}
            </div>
            {!form.id && !isGuru && (
              <label className="flex items-center gap-2 border-t border-border pt-3 text-sm font-medium">
                <Checkbox checked={!!form.semua} onCheckedChange={(v) => setForm({ ...form, semua: !!v })} />
                Tambahkan ke semua rombel
              </label>
            )}
            <div className="flex gap-2">
              <Button size="sm" className="rounded-xl" disabled={!form.name.trim() || !form.dimensions.length || send.isPending}
                onClick={() => send.mutate({ action: 'kegiatan', ...form })}>Simpan kegiatan</Button>
              <Button size="sm" variant="ghost" onClick={() => setForm(null)}>Batal</Button>
            </div>
          </div>
        )}
      </section>

      {active && (
        <section className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-sm font-bold">Capaian murid — {active.name}</h3>
            <ExcelButtons
              filename={`kokurikuler-${className}-${active.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.xlsx`}
              sheet={() => kokurikulerSheet(students, active.dimensions, (id, d) => level(id, active.id, d))}
              guide={['Isi capaian dengan angka: 1 = Berkembang, 2 = Cakap, 3 = Mahir.', 'Sel kosong tidak mengubah isian yang sudah ada.', 'Jangan mengubah judul kolom, NIS, dan nama.']}
              onRows={(grid) => {
                const r = parseKokurikuler(grid, students, active.dimensions)
                edit([...r.values].map(([id, v]) => [id, { capaian: Object.fromEntries(Object.entries(v).map(([d, l]) => [`${active.id}:${d}`, l])) }]))
                if (r.errors.length) toast.warning(r.errors.slice(0, 4).join('\n'))
                toast.info(`${r.values.size} murid terbaca. Periksa tabel lalu tekan Simpan.`)
              }}
            />
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs">
                <tr>
                  <th className="min-w-[150px] p-2">Nama murid</th>
                  {active.dimensions.map((d) => (
                    <th key={d} className="p-2 align-bottom">
                      <span className="mb-1 block">{short(d)}</span>
                      <select aria-label={`Isi semua ${short(d)}`} value="" className={selectCls}
                        onChange={(e) => edit(students.map((s) => [s.id, { capaian: { [`${active.id}:${d}`]: Number(e.target.value) } }]))}>
                        <option value="" disabled>Isi semua…</option>
                        {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                      </select>
                    </th>
                  ))}
                  <th className="min-w-[280px] p-2">Deskripsi di rapor (gabungan semua kegiatan)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {students.map((s) => (
                  <tr key={s.id} className="align-top">
                    <td className="p-2 font-medium">{s.name}</td>
                    {active.dimensions.map((d) => (
                      <td key={d} className="p-2">
                        <select aria-label={`${short(d)} — ${s.name}`} className={selectCls} value={level(s.id, active.id, d)}
                          onChange={(e) => edit([[s.id, { capaian: { [`${active.id}:${d}`]: Number(e.target.value) } }]])}>
                          <option value={0}>–</option>
                          {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                        </select>
                      </td>
                    ))}
                    <td className="p-2">
                      <Textarea rows={3} maxLength={1200} className="rounded-lg text-xs"
                        value={drafts[s.id]?.deskripsi ?? s.manual ?? ''} placeholder={auto(s) || 'Terisi otomatis setelah capaian diisi'}
                        onChange={(e) => edit([[s.id, { deskripsi: e.target.value }]])} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Deskripsi kosong = kalimat otomatis (tampil samar) yang dicetak.</p>
            <Button disabled={!dirty || send.isPending} className="rounded-xl bg-violet-600 text-white hover:bg-violet-700"
              onClick={() => send.mutate({ action: 'banyak', rows: Object.entries(drafts).map(([id, d]) => ({ studentId: Number(id), ...d })) })}>
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan{dirty ? ` (${dirty} murid)` : ''}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
