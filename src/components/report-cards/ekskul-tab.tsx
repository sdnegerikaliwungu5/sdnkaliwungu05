'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, qs } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { EKSKUL_TEMPLATES, fillTemplate } from '@/lib/rapor-ekstra'
import { ekskulSheet, parseEkskul } from '@/lib/rapor-excel'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ExcelButtons } from './excel-buttons'
import type { PeriodProps } from './types'

interface Response {
  master: { id: number; name: string }[]
  students: { id: number; nis: string; name: string; entries: { ekskulId: number; keterangan: string }[] }[]
}

interface Entry {
  ikut: boolean
  keterangan: string
}

const selectCls = 'h-9 rounded-lg border border-border bg-background px-2 text-xs'

export function EkskulTab({ classId, className, semester, year }: PeriodProps) {
  const queryClient = useQueryClient()
  const isGuru = useAuthUI((s) => s.user?.role) === 'guru'
  const key = ['ekskul', classId, year, semester]
  const q = useQuery({
    queryKey: key,
    queryFn: () => apiGet<Response>(`/report-cards/ekskul${qs({ classId, year, semester })}`),
    enabled: !!classId,
  })
  const [activeId, setActiveId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [semua, setSemua] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Entry>>({})

  const master = q.data?.master ?? []
  const students = q.data?.students ?? []
  const active = master.find((m) => m.id === activeId) ?? master[0]

  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/report-cards/ekskul', { classId: Number(classId), year, semester, ...body }),
    onSuccess: (_r, body) => {
      if (body.action === 'peserta') setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith(`${body.ekskulId}:`))))
      if (body.action === 'master' && !body.id) {
        setName('')
        setSemua(false)
      }
      toast.success(body.action === 'hapus' ? `Dihapus dari kelas ${className}` : 'Tersimpan')
      void queryClient.invalidateQueries({ queryKey: ['ekskul'] })
      void queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const entry = (studentId: number): Entry => {
    const draft = drafts[`${active?.id}:${studentId}`]
    if (draft) return draft
    const saved = students.find((s) => s.id === studentId)?.entries.find((e) => e.ekskulId === active?.id)
    return { ikut: !!saved, keterangan: saved?.keterangan ?? '' }
  }

  const template = (i: number) => fillTemplate(EKSKUL_TEMPLATES[i].text, active.name)

  function edit(updates: [number, Partial<Entry>][]) {
    setDrafts((prev) => {
      const next = { ...prev }
      for (const [id, patch] of updates) {
        const merged = { ...entry(id), ...patch }
        // peserta baru langsung mendapat deskripsi contoh
        if (merged.ikut && !merged.keterangan.trim() && patch.keterangan === undefined) merged.keterangan = template(1)
        next[`${active.id}:${id}`] = merged
      }
      return next
    })
  }

  const dirtyIds = active ? students.filter((s) => drafts[`${active.id}:${s.id}`]).map((s) => s.id) : []
  const joined = students.filter((s) => entry(s.id).ikut)

  if (q.isPending) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
  if (q.isError) return <p className="text-sm text-rose-600">{(q.error as Error).message}</p>

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <h3 className="text-sm font-bold">Kegiatan ekstrakurikuler</h3>
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) send.mutate({ action: 'master', name, semua }) }}>
          <Input placeholder="Nama kegiatan, cth. Pramuka" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-10 max-w-xs rounded-xl" />
          <Button type="submit" variant="outline" className="h-10 rounded-xl" disabled={!name.trim() || send.isPending}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
          {!isGuru && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={semua} onCheckedChange={(v) => setSemua(!!v)} />
              Tambahkan ke semua rombel
            </label>
          )}
        </form>
        <div className="flex flex-wrap items-center gap-2">
          {master.map((m) => (
            <Button key={m.id} size="sm" variant="outline" onClick={() => setActiveId(m.id)}
              className={cn('rounded-xl', active?.id === m.id && 'border-violet-500 bg-violet-50 text-violet-800')}>
              {m.name}
            </Button>
          ))}
          {!master.length && <p className="text-xs text-muted-foreground">Belum ada kegiatan.</p>}
          {active && !isGuru && (
            <Button size="sm" variant="ghost" aria-label="Ganti nama (berlaku di semua rombel)"
              onClick={() => { const n = prompt('Nama baru (berlaku di semua rombel)', active.name); if (n?.trim()) send.mutate({ action: 'master', id: active.id, name: n }) }}>
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {active && (
            <Button size="sm" variant="ghost" aria-label="Hapus dari kelas ini"
              onClick={() => confirm(`Hapus "${active.name}" dari kelas ${className}? Peserta kelas ini pada semester ini ikut terhapus. Kelas lain tidak berubah.`)
                && send.mutate({ action: 'hapus', id: active.id })}>
              <Trash2 className="h-4 w-4 text-rose-600" />
            </Button>
          )}
        </div>
      </section>

      {active && (
        <section className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-sm font-bold">Peserta {active.name} — kelas {className} ({joined.length}/{students.length})</h3>
            <ExcelButtons
              filename={`ekskul-${className}-${active.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.xlsx`}
              sheet={() => ekskulSheet(students, entry)}
              guide={['Kolom Ikut diisi Ya atau Tidak.', 'Deskripsi kosong pada peserta akan diisi kalimat contoh.', 'Jangan mengubah judul kolom, NIS, dan nama.']}
              onRows={(grid) => {
                const r = parseEkskul(grid, students)
                edit([...r.values].map(([id, v]) => [id, { ikut: v.ikut, keterangan: v.keterangan || entry(id).keterangan || (v.ikut ? template(1) : '') }]))
                if (r.errors.length) toast.warning(r.errors.slice(0, 4).join('\n'))
                toast.info(`${r.values.size} murid terbaca. Periksa tabel lalu tekan Simpan.`)
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Template untuk semua peserta" value="" className={selectCls} disabled={!joined.length}
              onChange={(e) => edit(joined.map((s) => [s.id, { keterangan: template(Number(e.target.value)) }]))}>
              <option value="" disabled>Template untuk semua peserta…</option>
              {EKSKUL_TEMPLATES.map((t, i) => <option key={t.label} value={i}>{t.label}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs">
                <tr>
                  <th className="w-16 p-2">
                    <label className="flex items-center gap-1.5">
                      <Checkbox aria-label="Pilih semua murid" checked={students.length > 0 && joined.length === students.length}
                        onCheckedChange={(v) => edit(students.map((s) => [s.id, { ikut: !!v }]))} />
                      Ikut
                    </label>
                  </th>
                  <th className="min-w-[150px] p-2">Nama murid</th>
                  <th className="min-w-[320px] p-2">Deskripsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {students.map((s) => {
                  const e = entry(s.id)
                  return (
                    <tr key={s.id} className="align-top">
                      <td className="p-2">
                        <Checkbox aria-label={`${s.name} ikut`} checked={e.ikut} onCheckedChange={(v) => edit([[s.id, { ikut: !!v }]])} />
                      </td>
                      <td className="p-2 font-medium">{s.name}</td>
                      <td className="space-y-1.5 p-2">
                        {e.ikut && (
                          <>
                            <Textarea rows={2} maxLength={500} value={e.keterangan} aria-label={`Deskripsi ${s.name}`} className="rounded-lg text-xs"
                              onChange={(ev) => edit([[s.id, { keterangan: ev.target.value }]])} />
                            <select aria-label={`Template ${s.name}`} value="" className={selectCls}
                              onChange={(ev) => edit([[s.id, { keterangan: template(Number(ev.target.value)) }]])}>
                              <option value="" disabled>Pakai template…</option>
                              {EKSKUL_TEMPLATES.map((t, i) => <option key={t.label} value={i}>{t.label}</option>)}
                            </select>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <Button disabled={!dirtyIds.length || send.isPending} className="rounded-xl bg-violet-600 text-white hover:bg-violet-700"
              onClick={() => send.mutate({ action: 'peserta', ekskulId: active.id, rows: dirtyIds.map((id) => ({ studentId: id, ...entry(id) })) })}>
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan{dirtyIds.length ? ` (${dirtyIds.length} murid)` : ''}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
