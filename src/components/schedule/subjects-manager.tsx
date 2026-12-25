'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, GraduationCap, Pencil, Plus, Trash2, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { apiDelete, apiGet, apiPatch, apiPost, qs } from '@/lib/api'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { OrderNumber } from '@/components/shared/order-number'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, inputClass, Panel, type Info } from './shared'

interface SubjectItem {
  no: number
  id: number
  name: string
  category: string
  academicYear: string
  order: number
  levels: number[]
  tpCount: number
  gradeCount: number
}

/**
 * Pusat kelola mata pelajaran — satu-satunya tempat mengatur daftar mapel
 * (sebelumnya tersebar di Buku Induk dan modul Nilai).
 * Mode "Sekolah": template mapel TA berjalan (nama, kelompok, urutan, kelas default).
 * Mode "Rombel": aktifkan / urutkan mapel untuk satu rombel tertentu.
 */
export function SubjectsManager({ info, year, onSubjectsChanged }: {
  info: Info
  year: string
  onSubjectsChanged: () => void
}) {
  const queryClient = useQueryClient()
  const [scope, setScope] = useState<'school' | 'class'>('school')
  const [classId, setClassId] = useState<number>(info.classes[0]?.id ?? 0)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('wajib')
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState<SubjectItem | null>(null)
  const [editName, setEditName] = useState('')
  const [editCategory, setEditCategory] = useState('wajib')
  const [deleting, setDeleting] = useState<SubjectItem | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const schoolQ = useQuery({
    queryKey: ['subjects', 'manage', year],
    queryFn: () => apiGet<SubjectItem[]>(`/subjects${qs({ year })}`),
  })
  const classQ = useQuery({
    queryKey: ['subjects', 'manage', year, classId],
    queryFn: () => apiGet<SubjectItem[]>(`/subjects${qs({ year, classId })}`),
    enabled: scope === 'class' && !!classId,
  })

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['subjects'] })
    queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
    queryClient.invalidateQueries({ queryKey: ['grades'] })
    queryClient.invalidateQueries({ queryKey: ['report-cards'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    onSubjectsChanged()
  }

  async function run(fn: () => Promise<void>, done: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(done)
      setName('')
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const add = () => {
    const trimmed = name.trim()
    if (!trimmed) return toast.error('Tulis nama mata pelajarannya dulu')
    void run(
      () => apiPost('/subjects', scope === 'class' ? { name: trimmed, category, classId, year } : { name: trimmed, category, year }),
      scope === 'class' ? `Mapel "${trimmed}" diaktifkan di kelas` : `Mapel "${trimmed}" ditambahkan`
    )
  }

  const activate = (s: SubjectItem) =>
    void run(() => apiPost('/subjects', { name: s.name, classId, year }), `Mapel "${s.name}" diaktifkan di kelas`)

  const removeFromClass = (s: SubjectItem) =>
    void run(() => apiDelete(`/subjects/${s.id}${qs({ classId })}`), `Mapel "${s.name}" dikeluarkan dari kelas`)

  const reorder = (id: number, number: number) =>
    void run(
      () => apiPost('/subjects/reorder', scope === 'class' ? { id, number, classId } : { id, number }),
      'Urutan mapel diperbarui'
    )

  const toggleLevel = (s: SubjectItem, level: number) => {
    const levels = s.levels.includes(level) ? s.levels.filter((n) => n !== level) : [...s.levels, level]
    void run(() => apiPatch(`/subjects/${s.id}`, { levels }), `Kelas default ${s.name} diperbarui`)
  }

  async function saveRename() {
    if (!edit) return
    const trimmed = editName.trim()
    if (!trimmed) return toast.error('Nama mata pelajaran wajib diisi')
    setBusy(true)
    try {
      await apiPatch(`/subjects/${edit.id}`, { name: trimmed, category: editCategory })
      toast.success('Mata pelajaran diperbarui', { description: `${edit.name} → ${trimmed}` })
      setEdit(null)
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memperbarui mapel')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await apiDelete(`/subjects/${deleting.id}`)
      toast.success('Dikeluarkan dari template', { description: deleting.name })
      setDeleting(null)
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus mapel')
    } finally {
      setDeleteBusy(false)
    }
  }

  const categoryBadge = (c: string) =>
    c === 'mulok' ? (
      <Badge className="rounded-md bg-amber-100 px-1.5 py-0 text-[10px] font-semibold text-amber-700">Mulok</Badge>
    ) : null

  const row = (s: SubjectItem, mode: 'school' | 'class') => (
    <li key={s.id} className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-background/60 px-3 py-2">
      <OrderNumber label={s.name} value={s.no} disabled={busy} onCommit={(n) => reorder(s.id, n)} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">
          {s.name} {categoryBadge(s.category)}
        </p>
        <p className="text-[11px] text-muted-foreground">{s.tpCount} TP · {s.gradeCount} nilai</p>
      </div>
      {mode === 'school' && (
        <div className="hidden flex-wrap gap-1 sm:flex">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={s.levels.includes(n)}
              aria-label={`${s.name} default di kelas ${n}`}
              onClick={() => toggleLevel(s, n)}
              className={`h-6 w-6 rounded-md border text-[11px] font-semibold ${
                s.levels.includes(n) ? 'border-teal-600 bg-teal-600 text-white' : 'border-border text-slate-400'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      {mode === 'school' ? (
        <>
          <button
            onClick={() => {
              setEdit(s)
              setEditName(s.name)
              setEditCategory(s.category)
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-slate-700"
            title="Edit nama / kelompok"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setDeleting(s)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
            title="Keluarkan dari template"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" disabled={busy} onClick={() => removeFromClass(s)}>
          <Trash2 className="h-3.5 w-3.5" /> Keluarkan
        </Button>
      )}
    </li>
  )

  const activeIds = new Set((classQ.data ?? []).map((s) => s.id))
  const inactive = (schoolQ.data ?? []).filter((s) => !activeIds.has(s.id))

  return (
    <div className="space-y-4">
      <Panel
        title="Mata Pelajaran"
        hint={`Satu-satunya tempat mengatur daftar mapel — otomatis dipakai modul Nilai, Rapor, dan Buku Induk. Berlaku TA ${year}.`}
      >
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'school', label: 'Sekolah (template)', icon: BookOpen },
              { key: 'class', label: 'Rombel tertentu', icon: UsersRound },
            ] as const
          ).map((t) => (
            <Button key={t.key} size="sm" variant={scope === t.key ? 'default' : 'outline'} className="rounded-xl" onClick={() => setScope(t.key)}>
              <t.icon className="size-4" /> {t.label}
            </Button>
          ))}
          {scope === 'class' && (
            <select className={`${inputClass} h-9`} value={classId} onChange={(e) => setClassId(Number(e.target.value))} aria-label="Pilih kelas">
              {info.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* tambah mapel */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_180px_auto]">
          <Field label="Nama mata pelajaran baru">
            <Input
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder={scope === 'class' ? 'cth. Bahasa Sunda (khusus kelas ini)' : 'cth. Pendidikan Pancasila'}
              className="h-9 rounded-xl text-sm"
            />
          </Field>
          <Field label="Kelompok">
            <select className={`${inputClass} h-9 text-sm`} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="wajib">Mata Pelajaran Wajib</option>
              <option value="mulok">Muatan Lokal</option>
            </select>
          </Field>
          <div className="flex items-end">
            <Button size="sm" className="rounded-xl bg-teal-600 hover:bg-teal-700" disabled={busy} onClick={add}>
              <Plus className="size-4" /> Tambah
            </Button>
          </div>
        </div>

        <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {scope === 'school'
            ? (schoolQ.data ?? []).map((s) => row(s, 'school'))
            : (classQ.data ?? []).map((s) => row(s, 'class'))}
          {scope === 'school' && !schoolQ.data?.length && (
            <li className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Belum ada mata pelajaran untuk TA ini.
            </li>
          )}
          {scope === 'class' && classQ.data && !classQ.data.length && (
            <li className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Belum ada mapel di kelas ini — aktifkan dari daftar di bawah atau tambah baru.
            </li>
          )}
        </ul>

        {scope === 'school' && (
          <p className="text-xs text-muted-foreground">
            Tombol angka 1–6 = kelas default yang memakai mapel itu. Ketik kotak nomor di kiri untuk mengubah urutan; pemilik lama nomor itu pindah ke urutan terakhir.
          </p>
        )}

        {scope === 'class' && !!classQ.data?.length && (
          <p className="text-xs text-muted-foreground">
            Urutan di sini khusus kelas terpilih dan menjadi urutan kolom nilai rapor rombel tersebut.
          </p>
        )}
      </Panel>

      {scope === 'class' && (
        <Panel title="Aktifkan mapel template di kelas ini" hint="Klik mapel untuk mengaktifkannya pada rombel terpilih.">
          {inactive.length ? (
            <div className="flex flex-wrap gap-1.5">
              {inactive.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={busy}
                  onClick={() => activate(s)}
                  className="rounded-lg border border-dashed border-teal-400 px-2.5 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 disabled:opacity-50"
                >
                  <Plus className="mr-1 inline size-3" />
                  {s.name} {categoryBadge(s.category)}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Semua mapel template sudah dipakai di kelas ini.</p>
          )}
        </Panel>
      )}

      {/* Dialog edit nama/kelompok */}
      <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Edit Mata Pelajaran</DialogTitle>
            <DialogDescription className="text-xs">Nama dan kelompok berlaku untuk semua kelas yang memakainya. Nilai tidak berubah.</DialogDescription>
          </DialogHeader>
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && saveRename()}
            placeholder="Nama mata pelajaran"
            className="h-10 rounded-xl"
          />
          <select
            value={editCategory}
            onChange={(e) => setEditCategory(e.target.value)}
            aria-label="Kelompok mata pelajaran"
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="wajib">Mata Pelajaran Wajib</option>
            <option value="mulok">Muatan Lokal</option>
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEdit(null)} className="h-9 rounded-xl">
              Batal
            </Button>
            <Button onClick={saveRename} disabled={busy} className="h-9 rounded-xl bg-teal-600 hover:bg-teal-700">
              Simpan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus */}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`Keluarkan ${deleting?.name ?? ''} dari template?`}
        confirmLabel="Ya, keluarkan"
        desc="Nilai dan TP yang sudah diinput tidak dihapus. Kelas yang sudah memakainya tetap punya mapel ini; melepasnya dilakukan lewat mode Rombel."
        loading={deleteBusy}
        onConfirm={handleDelete}
      />
    </div>
  )
}
