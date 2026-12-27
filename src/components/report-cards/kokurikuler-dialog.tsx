'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, qs } from '@/lib/api'
import { describeKokurikuler, DIMENSIONS, LEVELS } from '@/lib/rapor-ekstra'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Kegiatan { id: number; name: string; dimensions: string[] }
interface Murid { id: number; name: string; capaian: Record<string, number>; manual: string | null }
interface Data { kegiatan: Kegiatan[]; students: Murid[] }
export interface PeriodProps { classId: string; className: string; semester: string; year: string }

const selectClass = 'h-10 w-full rounded-xl border border-input bg-background px-3 text-sm'
const dimensionLabel = (key: string) => DIMENSIONS.find((d) => d.key === key)?.label ?? key

export function KokurikulerDialog({ open, onOpenChange, ...period }: PeriodProps & { open: boolean; onOpenChange: (v: boolean) => void }) {
  const client = useQueryClient()
  const { classId, className, semester, year } = period
  const query = useQuery({
    queryKey: ['kokurikuler', classId, semester, year],
    queryFn: () => apiGet<Data>(`/report-cards/kokurikuler${qs({ classId, semester, year })}`),
    enabled: open && !!classId,
  })
  const [tab, setTab] = useState<'kegiatan' | 'capaian'>('kegiatan')
  const [form, setForm] = useState<{ id?: number; name: string; dimensions: string[] }>({ name: '', dimensions: [] })
  const [studentId, setStudentId] = useState(0)
  const [busy, setBusy] = useState(false)

  const data = query.data
  const student = data?.students.find((s) => s.id === studentId) ?? data?.students[0]

  async function send(body: Record<string, unknown>, message: string) {
    setBusy(true)
    try {
      await apiPost('/report-cards/kokurikuler', { ...body, classId: Number(classId), semester, year })
      toast.success(message)
      await client.invalidateQueries({ queryKey: ['kokurikuler'] })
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
          <DialogTitle className="text-base">Kokurikuler Kelas {className}</DialogTitle>
          <DialogDescription>Semester {semester} · TA {year}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          {([['kegiatan', '1. Kegiatan kelas'], ['capaian', '2. Capaian murid']] as const).map(([key, label]) => (
            <Button key={key} variant={tab === key ? 'default' : 'outline'} className="rounded-xl" onClick={() => setTab(key)}>{label}</Button>
          ))}
        </div>

        {!data ? (
          <p className="text-sm text-muted-foreground">{query.error?.message ?? 'Memuat…'}</p>
        ) : tab === 'kegiatan' ? (
          <div className="space-y-3">
            {data.kegiatan.map((k) => (
              <div key={k.id} className="flex items-start gap-2 rounded-xl border border-border p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{k.name}</p>
                  <p className="text-xs text-muted-foreground">{k.dimensions.map(dimensionLabel).join(' · ')}</p>
                </div>
                <Button size="icon" variant="ghost" aria-label={`Ubah ${k.name}`} onClick={() => setForm(k)}><Pencil className="size-4" /></Button>
                <Button size="icon" variant="ghost" aria-label={`Hapus ${k.name}`} disabled={busy}
                  onClick={() => window.confirm(`Hapus "${k.name}" beserta capaian muridnya?`) && void send({ action: 'hapus', id: k.id }, 'Kegiatan dihapus')}>
                  <Trash2 className="size-4 text-rose-600" />
                </Button>
              </div>
            ))}
            <div className="space-y-2 rounded-xl bg-muted/40 p-3">
              <p className="text-xs font-semibold">{form.id ? 'Ubah kegiatan' : 'Tambah kegiatan'}</p>
              <Input value={form.name} maxLength={100} placeholder="cth. Kebun Sekolah" aria-label="Nama kegiatan" className="rounded-xl bg-background"
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <p className="text-xs text-muted-foreground">Dimensi profil lulusan yang dinilai:</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {DIMENSIONS.map((d) => (
                  <label key={d.key} className="flex items-start gap-2 text-xs">
                    <input type="checkbox" className="mt-0.5" checked={form.dimensions.includes(d.key)}
                      onChange={(e) => setForm({ ...form, dimensions: e.target.checked ? [...form.dimensions, d.key] : form.dimensions.filter((x) => x !== d.key) })} />
                    {d.label}
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                {form.id && <Button variant="outline" className="rounded-xl" onClick={() => setForm({ name: '', dimensions: [] })}>Batal</Button>}
                <Button className="rounded-xl" disabled={busy || !form.name.trim() || !form.dimensions.length}
                  onClick={async () => {
                    if (await send({ action: 'kegiatan', ...form }, 'Kegiatan disimpan')) setForm({ name: '', dimensions: [] })
                  }}>
                  Simpan kegiatan
                </Button>
              </div>
            </div>
          </div>
        ) : !data.kegiatan.length ? (
          <p className="text-sm text-muted-foreground">Tambahkan kegiatan kelas dulu di bagian 1.</p>
        ) : !student ? (
          <p className="text-sm text-muted-foreground">Belum ada murid di kelas ini.</p>
        ) : (
          <div className="space-y-3">
            <select className={selectClass} aria-label="Pilih murid" value={student.id} onChange={(e) => setStudentId(Number(e.target.value))}>
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{Object.keys(s.capaian).length ? ' ✓' : ''}</option>
              ))}
            </select>
            <StudentForm key={student.id} student={student} kegiatan={data.kegiatan} busy={busy}
              onSave={async (capaian, deskripsi) => {
                if (await send({ action: 'murid', studentId: student.id, capaian, deskripsi }, `Capaian ${student.name} disimpan`)) {
                  const next = data.students[data.students.findIndex((s) => s.id === student.id) + 1]
                  if (next) setStudentId(next.id)
                }
              }} />
          </div>
        )}
        {busy && <Loader2 className="mx-auto size-4 animate-spin" />}
      </DialogContent>
    </Dialog>
  )
}

function StudentForm({ student, kegiatan, busy, onSave }: {
  student: Murid
  kegiatan: Kegiatan[]
  busy: boolean
  onSave: (capaian: Record<string, number>, deskripsi: string | null) => void
}) {
  const [capaian, setCapaian] = useState(student.capaian)
  const [manual, setManual] = useState<string | null>(student.manual)
  const auto = describeKokurikuler(student.name, kegiatan.flatMap((k) =>
    k.dimensions.flatMap((dimension) => {
      const level = capaian[`${k.id}:${dimension}`]
      return level ? [{ kegiatan: k.name, dimension, level }] : []
    })
  ))

  return (
    <div className="space-y-3">
      {kegiatan.map((k) => (
        <div key={k.id} className="space-y-1.5 rounded-xl border border-border p-3">
          <p className="text-sm font-semibold">{k.name}</p>
          {k.dimensions.map((dimension) => (
            <label key={dimension} className="flex items-center justify-between gap-2 text-xs">
              <span>{dimensionLabel(dimension)}</span>
              <select className="h-9 shrink-0 rounded-lg border border-input bg-background px-2"
                value={capaian[`${k.id}:${dimension}`] ?? 0}
                onChange={(e) => setCapaian({ ...capaian, [`${k.id}:${dimension}`]: Number(e.target.value) })}>
                <option value={0}>Belum diisi</option>
                {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.value} - {l.label}</option>)}
              </select>
            </label>
          ))}
        </div>
      ))}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold">Deskripsi di rapor {manual === null ? '(otomatis)' : '(diedit)'}</p>
        <Textarea value={manual ?? auto} maxLength={1200} className="min-h-[96px] rounded-xl text-sm" aria-label="Deskripsi kokurikuler"
          placeholder="Terisi otomatis setelah capaian dipilih" onChange={(e) => setManual(e.target.value)} />
        {manual !== null && <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setManual(null)}>Kembali ke deskripsi otomatis</Button>}
      </div>
      <Button className="w-full rounded-xl" disabled={busy} onClick={() => onSave(capaian, manual?.trim() ? manual : null)}>Simpan & lanjut murid berikutnya</Button>
    </div>
  )
}
