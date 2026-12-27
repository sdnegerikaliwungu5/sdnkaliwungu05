'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, qs } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { EKSKUL_TEMPLATES, fillTemplate } from '@/lib/rapor-ekstra'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { PeriodProps } from './kokurikuler-dialog'

interface Entry { ekskulId: number; keterangan: string }
interface Murid { id: number; name: string; entries: Entry[] }
interface Master { id: number; name: string }
interface Data { master: Master[]; students: Murid[] }

const selectClass = 'h-10 w-full rounded-xl border border-input bg-background px-3 text-sm'

export function EkskulDialog({ open, onOpenChange, ...period }: PeriodProps & { open: boolean; onOpenChange: (v: boolean) => void }) {
  const client = useQueryClient()
  const { classId, className, semester, year } = period
  const isGuru = useAuthUI((s) => s.user?.role === 'guru')
  const query = useQuery({
    queryKey: ['ekskul', classId, semester, year],
    queryFn: () => apiGet<Data>(`/report-cards/ekskul${qs({ classId, semester, year })}`),
    enabled: open && !!classId,
  })
  const [tab, setTab] = useState<'daftar' | 'isi' | 'murid'>('daftar')
  const [name, setName] = useState('')
  const [apply, setApply] = useState({ ekskulId: 0, target: 'kelas', studentId: 0, keterangan: EKSKUL_TEMPLATES[1].text as string, timpa: false })
  const [studentId, setStudentId] = useState(0)
  const [busy, setBusy] = useState(false)

  const data = query.data
  const student = data?.students.find((s) => s.id === studentId) ?? data?.students[0]

  async function send(body: Record<string, unknown>, message: string) {
    setBusy(true)
    try {
      const res = await apiPost<{ ditambah?: number; diganti?: number }>('/report-cards/ekskul', { classId: Number(classId), semester, year, ...body })
      toast.success(message, res.ditambah !== undefined ? { description: `${res.ditambah} murid ditambahkan, ${res.diganti} diganti` } : undefined)
      await client.invalidateQueries({ queryKey: ['ekskul'] })
      void client.invalidateQueries({ queryKey: ['report-cards'] })
      return true
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base">Ekstrakurikuler Kelas {className}</DialogTitle>
          <DialogDescription>Semester {semester} · TA {year}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2">
          {([['daftar', 'Daftar ekskul'], ['isi', 'Isi sekaligus'], ['murid', 'Per murid']] as const).map(([key, label]) => (
            <Button key={key} variant={tab === key ? 'default' : 'outline'} className="rounded-xl px-2 text-xs" onClick={() => setTab(key)}>{label}</Button>
          ))}
        </div>

        {!data ? (
          <p className="text-sm text-muted-foreground">{query.error?.message ?? 'Memuat…'}</p>
        ) : tab === 'daftar' ? (
          <div className="space-y-2">
            {data.master.map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                <span className="flex-1">{m.name}</span>
                {!isGuru && (
                  <Button size="icon" variant="ghost" aria-label={`Hapus ${m.name}`} disabled={busy}
                    onClick={() => window.confirm(`Hapus "${m.name}"? Isian ekskul ini di semua rapor ikut terhapus.`) && void send({ action: 'hapus', id: m.id }, 'Ekskul dihapus')}>
                    <Trash2 className="size-4 text-rose-600" />
                  </Button>
                )}
              </div>
            ))}
            <div className="flex gap-2">
              <Input value={name} maxLength={80} placeholder="cth. Pramuka" aria-label="Nama ekstrakurikuler" className="rounded-xl" onChange={(e) => setName(e.target.value)} />
              <Button className="rounded-xl" disabled={busy || !name.trim()} onClick={async () => { if (await send({ action: 'master', name }, 'Ekskul ditambahkan')) setName('') }}>Tambah</Button>
            </div>
          </div>
        ) : !data.master.length ? (
          <p className="text-sm text-muted-foreground">Tambahkan nama ekskul dulu di “Daftar ekskul”.</p>
        ) : tab === 'isi' ? (
          <div className="space-y-2">
            <select className={selectClass} aria-label="Ekstrakurikuler" value={apply.ekskulId} onChange={(e) => setApply({ ...apply, ekskulId: Number(e.target.value) })}>
              <option value={0}>Pilih ekstrakurikuler…</option>
              {data.master.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select className={selectClass} aria-label="Berlaku untuk" value={apply.target} onChange={(e) => setApply({ ...apply, target: e.target.value })}>
              {!isGuru && <option value="semua">Semua rombel</option>}
              <option value="kelas">Semua murid kelas {className}</option>
              <option value="murid">Satu murid</option>
            </select>
            {apply.target === 'murid' && (
              <select className={selectClass} aria-label="Murid" value={apply.studentId} onChange={(e) => setApply({ ...apply, studentId: Number(e.target.value) })}>
                <option value={0}>Pilih murid…</option>
                {data.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
            <TemplatePicker onPick={(text) => setApply({ ...apply, keterangan: text })} />
            <Textarea value={apply.keterangan} maxLength={500} aria-label="Keterangan" className="min-h-[80px] rounded-xl text-sm" onChange={(e) => setApply({ ...apply, keterangan: e.target.value })} />
            <p className="text-xs text-muted-foreground">{'{ekskul}'} otomatis diganti nama kegiatannya.</p>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={apply.timpa} onChange={(e) => setApply({ ...apply, timpa: e.target.checked })} />
              Ganti juga keterangan yang sudah terisi
            </label>
            <Button className="w-full rounded-xl" disabled={busy || !apply.ekskulId || !apply.keterangan.trim() || (apply.target === 'murid' && !apply.studentId)}
              onClick={() => void send({ action: 'terapkan', ...apply }, 'Ekskul diterapkan')}>
              Terapkan
            </Button>
          </div>
        ) : !student ? (
          <p className="text-sm text-muted-foreground">Belum ada murid di kelas ini.</p>
        ) : (
          <div className="space-y-3">
            <select className={selectClass} aria-label="Pilih murid" value={student.id} onChange={(e) => setStudentId(Number(e.target.value))}>
              {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.entries.length})</option>)}
            </select>
            <StudentEntries key={`${student.id}|${JSON.stringify(student.entries)}`} student={student} master={data.master} busy={busy}
              onSave={(entries) => void send({ action: 'murid', studentId: student.id, entries }, `Ekskul ${student.name} disimpan`)} />
          </div>
        )}
        {busy && <Loader2 className="mx-auto size-4 animate-spin" />}
      </DialogContent>
    </Dialog>
  )
}

function TemplatePicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">Template:</span>
      {EKSKUL_TEMPLATES.map((t) => (
        <Button key={t.label} type="button" size="sm" variant="outline" className="h-7 rounded-lg text-xs" onClick={() => onPick(t.text)}>{t.label}</Button>
      ))}
    </div>
  )
}

function StudentEntries({ student, master, busy, onSave }: { student: Murid; master: Master[]; busy: boolean; onSave: (entries: Entry[]) => void }) {
  const [entries, setEntries] = useState<Entry[]>(student.entries.map((e) => ({ ekskulId: e.ekskulId, keterangan: e.keterangan })))
  const nameOf = (id: number) => master.find((m) => m.id === id)?.name ?? ''
  const unused = master.filter((m) => !entries.some((e) => e.ekskulId === m.id))
  const set = (id: number, keterangan: string) => setEntries(entries.map((e) => (e.ekskulId === id ? { ...e, keterangan } : e)))

  return (
    <div className="space-y-3">
      {entries.map((e) => (
        <div key={e.ekskulId} className="space-y-1.5 rounded-xl border border-border p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{nameOf(e.ekskulId)}</p>
            <Button size="icon" variant="ghost" aria-label={`Lepas ${nameOf(e.ekskulId)}`} onClick={() => setEntries(entries.filter((x) => x.ekskulId !== e.ekskulId))}><X className="size-4" /></Button>
          </div>
          <TemplatePicker onPick={(text) => set(e.ekskulId, fillTemplate(text, nameOf(e.ekskulId)))} />
          <Textarea value={e.keterangan} maxLength={500} aria-label={`Keterangan ${nameOf(e.ekskulId)}`} className="min-h-[72px] rounded-xl text-sm" onChange={(ev) => set(e.ekskulId, ev.target.value)} />
        </div>
      ))}
      {unused.length > 0 && (
        <select className={selectClass} aria-label="Tambah ekskul untuk murid ini" value={0}
          onChange={(e) => {
            const id = Number(e.target.value)
            setEntries([...entries, { ekskulId: id, keterangan: fillTemplate(EKSKUL_TEMPLATES[1].text, nameOf(id)) }])
          }}>
          <option value={0}>+ Tambah ekskul…</option>
          {unused.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      )}
      <Button className="w-full rounded-xl" disabled={busy} onClick={() => onSave(entries)}>Simpan</Button>
    </div>
  )
}
