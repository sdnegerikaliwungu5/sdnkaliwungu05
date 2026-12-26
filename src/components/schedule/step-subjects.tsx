'use client'

import { useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '@/lib/api'
import { subjectColor } from '@/lib/jadwal/model'
import { Card, Chip, inputClass, toggled, type Payload, type SubjectInfo } from './shared'

const LEVELS = [1, 2, 3, 4, 5, 6]

export function StepSubjects({ data, reload }: { data: Payload; reload: () => Promise<unknown> }) {
  const [name, setName] = useState('')
  const [levels, setLevels] = useState(LEVELS)
  const [busy, setBusy] = useState(false)
  const [order, setOrder] = useState<number[] | null>(null)
  const [removing, setRemoving] = useState<(SubjectInfo & { tps: number; grades: number }) | null>(null)
  const [unchecking, setUnchecking] = useState<{ subject: SubjectInfo; levels: number[]; removed: number[]; tps: number; grades: number } | null>(null)
  // di luar mode edit daftar terkunci, agar tidak ada yang berubah/terhapus karena salah sentuh
  const [editing, setEditing] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const ids = order ?? data.subjects.map((s) => s.id)
  const list = ids.flatMap((id) => data.subjects.find((s) => s.id === id) ?? [])

  async function run(task: () => Promise<unknown>) {
    setBusy(true)
    try {
      await task()
      await reload()
      return true
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
      return false
    } finally {
      setBusy(false)
    }
  }

  /** cek dulu apakah sudah ada nilai/TP sebelum menampilkan konfirmasi */
  async function askRemove(subject: SubjectInfo) {
    try {
      const used = await apiGet<{ tps: number; grades: number }>(`/jadwal/mapel?id=${subject.id}`)
      setRemoving({ ...subject, ...used })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memeriksa nilai mata pelajaran')
    }
  }

  /** lepas centang kelas: minta konfirmasi ketik bila kelas itu sudah punya TP/nilai */
  async function changeLevels(subject: SubjectInfo, levels: number[]) {
    if (!levels.length) return askRemove(subject)
    const removed = subject.levels.filter((n) => !levels.includes(n))
    if (removed.length) {
      try {
        const used = await apiGet<{ tps: number; grades: number }>(`/jadwal/mapel?id=${subject.id}&levels=${removed.join(',')}`)
        if (used.tps + used.grades > 0) return setUnchecking({ subject, levels, removed, ...used })
      } catch (e) {
        return void toast.error(e instanceof Error ? e.message : 'Gagal memeriksa nilai mata pelajaran')
      }
    }
    await run(() => apiPatch('/jadwal/mapel', { id: subject.id, levels }))
  }

  const hasData = !!removing && removing.tps + removing.grades > 0

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !levels.length) return toast.error('Isi nama mata pelajaran dan pilih kelasnya')
    if (await run(() => apiPost('/jadwal/mapel', { name: name.trim(), levels }))) {
      setName('')
      setLevels(LEVELS)
    }
  }

  async function dragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const next = arrayMove(ids, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id)))
    setOrder(next)
    await run(() => apiPut('/jadwal/mapel', { ids: next }))
    setOrder(null)
  }

  return (
    <Card title="Mata pelajaran tiap kelas" hint="Daftar ini otomatis dipakai di modul Nilai. Tekan Edit untuk mengubah nama, kelas, urutan, atau menghapus.">
      <form onSubmit={add} className="space-y-2 rounded-xl bg-teal-50/60 p-3">
        <div className="flex gap-2">
          <input className={`${inputClass} min-w-0 flex-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama mata pelajaran, mis. Matematika" aria-label="Nama mata pelajaran baru" />
          <Button type="submit" disabled={busy} className="h-10 rounded-xl bg-teal-600 text-white hover:bg-teal-700">
            <Plus className="size-4" /> Tambah
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Untuk kelas</span>
          {LEVELS.map((n) => (
            <Chip key={n} on={levels.includes(n)} onClick={() => setLevels(toggled(levels, n))} label={`Kelas ${n}`}>{n}</Chip>
          ))}
        </div>
      </form>

      {list.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{editing ? 'Seret pegangan untuk mengurutkan; ketuk angka untuk memilih kelas.' : 'Daftar terkunci.'}</p>
          <Button type="button" variant={editing ? 'default' : 'outline'} size="sm" onClick={() => setEditing(!editing)}
            className={editing ? 'rounded-xl bg-teal-600 text-white hover:bg-teal-700' : 'rounded-xl'}>
            {editing ? <Check className="size-4" /> : <Pencil className="size-4" />} {editing ? 'Selesai' : 'Edit'}
          </Button>
        </div>
      )}
      {!list.length && <p className="py-4 text-center text-sm text-muted-foreground">Belum ada mata pelajaran.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {list.map((s) => (
              <Row key={s.id} subject={s} color={subjectColor(s.id, data.subjects.map((x) => x.id)).borderColor} busy={busy} editing={editing}
                onRename={(value) => void run(() => apiPatch('/jadwal/mapel', { id: s.id, name: value }))}
                onLevels={(value) => void changeLevels(s, value)}
                onRemove={() => void askRemove(s)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(v) => !v && setRemoving(null)}
        title={`Hapus mata pelajaran ${removing?.name ?? ''}?`}
        desc={hasData
          ? `Perhatian: ${removing.tps} tujuan pembelajaran dan ${removing.grades} isian nilai di modul Nilai (semua kelas, semester 1 dan 2) akan dihapus permanen. Riwayat nilai di Buku Induk dan Arsip Buku Daftar Nilai tidak berubah.`
          : 'Belum ada nilai maupun tujuan pembelajaran. Mapel akan hilang dari jadwal dan modul Nilai.'}
        typeToConfirm={hasData ? 'HAPUS' : undefined}
        loading={busy}
        onConfirm={async () => {
          const target = removing
          if (!target) return
          await run(() => apiDelete(`/jadwal/mapel?id=${target.id}`))
          setRemoving(null)
        }}
      />

      <ConfirmDialog
        open={!!unchecking}
        onOpenChange={(v) => !v && setUnchecking(null)}
        title={`Lepas ${unchecking?.subject.name ?? ''} dari kelas ${unchecking?.removed.join(', ') ?? ''}?`}
        desc={`Perhatian: ${unchecking?.tps ?? 0} tujuan pembelajaran dan ${unchecking?.grades ?? 0} isian nilai di modul Nilai untuk kelas tersebut (semester 1 dan 2) akan dihapus permanen. Riwayat nilai di Buku Induk dan Arsip Buku Daftar Nilai tidak berubah.`}
        confirmLabel="Ya, lepas dan hapus"
        typeToConfirm="HAPUS"
        loading={busy}
        onConfirm={async () => {
          const target = unchecking
          if (!target) return
          await run(() => apiPatch('/jadwal/mapel', { id: target.subject.id, levels: target.levels, deleteData: true }))
          setUnchecking(null)
        }}
      />
    </Card>
  )
}

function Row({ subject, color, busy, editing, onRename, onLevels, onRemove }: {
  subject: SubjectInfo
  color: string
  busy: boolean
  editing: boolean
  onRename: (name: string) => void
  onLevels: (levels: number[]) => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: subject.id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, borderLeftColor: color }}
      className={`flex flex-wrap items-center gap-2 rounded-xl border border-l-4 border-slate-200 bg-white p-2 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}>
      {editing && (
        <button type="button" {...attributes} {...listeners} aria-label={`Geser ${subject.name}`} className="cursor-grab touch-none p-1 text-slate-400">
          <GripVertical className="size-4" />
        </button>
      )}
      {editing ? (
        <input key={subject.name} defaultValue={subject.name} aria-label="Nama mata pelajaran"
          onBlur={(e) => {
            const value = e.target.value.trim()
            if (value && value !== subject.name) onRename(value)
            else e.target.value = subject.name
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="h-8 min-w-0 flex-1 basis-40 rounded-lg border border-slate-200 px-2 text-sm font-medium outline-none focus:border-teal-500" />
      ) : (
        <span className="min-w-0 flex-1 basis-40 px-2 text-sm font-medium">{subject.name}</span>
      )}
      <div className="flex flex-wrap items-center gap-1">
        {editing ? (
          <>
            {LEVELS.map((n) => (
              <Chip key={n} on={subject.levels.includes(n)} onClick={() => !busy && onLevels(toggled(subject.levels, n).sort())} label={`${subject.name} kelas ${n}`}>{n}</Chip>
            ))}
            <button type="button" onClick={onRemove} aria-label={`Hapus ${subject.name}`} className="ml-1 p-1.5 text-slate-400 hover:text-rose-600">
              <Trash2 className="size-4" />
            </button>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">{subject.levels.length === 6 ? 'Semua kelas' : subject.levels.length ? `Kelas ${subject.levels.join(', ')}` : 'Kelas tertentu'}</span>
        )}
      </div>
    </li>
  )
}
