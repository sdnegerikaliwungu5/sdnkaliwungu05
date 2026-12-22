'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import type { BukuStudent } from '@/components/buku-induk/types'

interface Room {
  id: number
  name: string
  level: number
  homeroomTeacher: { id: number; name: string } | null
  studentCount: number
}

const EMPTY = { id: 0, name: '', level: '1', teacher: '' }
const box = 'rounded-2xl border border-border/80 bg-card p-5 shadow-sm'
const select = 'h-10 w-full rounded-xl border border-border bg-background px-3 text-sm'

/** Tab Rombel: tambah/ubah/hapus kelas, wali kelas, dan penempatan siswa */
export function RombelView() {
  const queryClient = useQueryClient()
  const canEdit = useAuthUI((s) => s.user?.role) !== 'guru'
  const [form, setForm] = useState(EMPTY)
  const [source, setSource] = useState('none')
  const [target, setTarget] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<Room | null>(null)

  const roomsQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<Room[]>('/classes') })
  const teachersQ = useQuery({
    queryKey: ['teachers-all'],
    queryFn: () => apiGet<{ data: { id: number; name: string }[] }>('/teachers?all=1'),
  })
  const studentsQ = useQuery({
    queryKey: ['students-all', 'rombel'],
    queryFn: () => apiGet<{ data: BukuStudent[] }>('/students?all=1&status=Aktif'),
  })

  const rooms = [...(roomsQ.data ?? [])].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  const members = (studentsQ.data?.data ?? []).filter((s) =>
    source === 'none' ? !s.classId : String(s.classId) === source
  )

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true)
    try {
      await action()
      toast.success(message)
      for (const key of ['classes', 'students', 'students-all', 'buku-summary', 'dashboard']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      return true
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const body = { name: form.name.trim(), level: Number(form.level), homeroomTeacherId: form.teacher ? Number(form.teacher) : null }
    const done = await run(
      () => (form.id ? apiPatch(`/classes/${form.id}`, body) : apiPost('/classes', body)),
      form.id ? 'Rombel diperbarui' : 'Rombel ditambahkan'
    )
    if (done) setForm(EMPTY)
  }

  async function remove() {
    if (!deleting) return
    if (await run(() => apiDelete(`/classes/${deleting.id}`), 'Rombel dihapus')) {
      setDeleting(null)
      setForm(EMPTY)
      setSource('none')
      setPicked([])
    }
  }

  async function move() {
    const done = await run(
      () => apiPost(`/classes/${target}/students`, { studentIds: picked }),
      `${picked.length} siswa dipindahkan`
    )
    if (done) setPicked([])
  }

  return (
    <div className="space-y-4">
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`Hapus rombel ${deleting?.name ?? ''}?`}
        desc={
          deleting?.studentCount
            ? `Data ${deleting.studentCount} siswa (biodata, nilai, kehadiran, tabungan) tidak dihapus. Mereka menjadi "belum punya kelas" dan bisa ditempatkan lagi lewat Atur Anggota Rombel. TP semester ini melekat pada rombel lama, jadi nilai berjalan tidak tampil di rombel baru.`
            : 'Data siswa tidak dihapus.'
        }
        confirmLabel="Ya, hapus rombel"
        loading={busy}
        onConfirm={remove}
      />

      {canEdit && (
        <form onSubmit={save} className={box}>
          <h3 className="mb-3 text-sm font-semibold">{form.id ? 'Ubah Rombel' : 'Tambah Rombel'}</h3>
          <div className="grid gap-3 sm:grid-cols-[1fr_130px_1fr_auto]">
            <Input required maxLength={20} placeholder="Nama rombel, mis. 2A" aria-label="Nama rombel" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-xl" />
            <select aria-label="Tingkat" className={select} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>Tingkat {n}</option>)}
            </select>
            <select aria-label="Wali kelas" className={select} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })}>
              <option value="">Tanpa wali kelas</option>
              {teachersQ.data?.data.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy} className="h-10 rounded-xl"><Plus className="h-4 w-4" /> Simpan</Button>
              {form.id > 0 && <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={() => setForm(EMPTY)}>Batal</Button>}
            </div>
          </div>
        </form>
      )}

      <div className={box}>
        <h3 className="mb-3 text-sm font-semibold">Daftar Rombel</h3>
        {roomsQ.isLoading ? (
          <p className="text-sm text-muted-foreground">Memuat…</p>
        ) : !rooms.length ? (
          <p className="text-sm text-muted-foreground">Belum ada rombel.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {rooms.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Kelas {r.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.studentCount} siswa aktif · Wali: {r.homeroomTeacher?.name ?? '-'}
                  </p>
                </div>
                {canEdit && (
                  <>
                    <Button variant="ghost" size="sm" aria-label={`Ubah rombel ${r.name}`} onClick={() => setForm({ id: r.id, name: r.name, level: String(r.level), teacher: r.homeroomTeacher ? String(r.homeroomTeacher.id) : '' })}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" aria-label={`Hapus rombel ${r.name}`} disabled={busy} onClick={() => setDeleting(r)}><Trash2 className="h-4 w-4 text-rose-600" /></Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {canEdit && (
        <div className={box}>
          <h3 className="mb-3 text-sm font-semibold">Atur Anggota Rombel</h3>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <select aria-label="Rombel asal" className={select} value={source} onChange={(e) => { setSource(e.target.value); setPicked([]) }}>
              <option value="none">Dari: belum punya kelas</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>Dari: Kelas {r.name}</option>)}
            </select>
            <select aria-label="Rombel tujuan" className={select} value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Pindahkan ke…</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>Kelas {r.name}</option>)}
            </select>
            <Button className="h-10 rounded-xl" disabled={busy || !picked.length || !rooms.some((r) => String(r.id) === target) || target === source} onClick={move}>
              Pindahkan ({picked.length})
            </Button>
          </div>
          {!members.length ? (
            <p className="mt-3 text-sm text-muted-foreground">Tidak ada siswa di sini.</p>
          ) : (
            <div className="mt-3 max-h-80 overflow-y-auto">
              <label className="flex items-center gap-2 py-1.5 text-sm font-medium">
                <input type="checkbox" checked={members.every((s) => picked.includes(s.id))} onChange={(e) => setPicked(e.target.checked ? members.map((s) => s.id) : [])} />
                Pilih semua ({members.length})
              </label>
              {members.map((s) => (
                <label key={s.id} className="flex items-center gap-2 border-t border-border/50 py-1.5 text-sm">
                  <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{s.nis}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
