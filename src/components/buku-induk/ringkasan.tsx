'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Users,
  Mars,
  Venus,
  GraduationCap,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ArrowRight,
  BookOpen,
  CalendarClock,
  UserMinus,
  AlertTriangle,
  Settings2,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { StatRow } from '@/components/shared/stat-card'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { OrderNumber } from '@/components/shared/order-number'

interface SummaryResponse {
  academicYear: string
  semester: string
  totalAktif: number
  aktifL: number
  aktifP: number
  lulusTahunLalu: { year: number; count: number }
  totalLulus: number
  totalMutasi: number
  classes: { id: number; name: string; level: number; homeroomTeacher: string | null; studentCount: number }[]
  subjects: { id: number; name: string; category: string; levels: number[]; order: number; tpCount: number; gradeCount: number }[]
}

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
}
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

export function RingkasanView({
  onOpenStudents,
  onOpenLulus,
}: {
  onOpenStudents: () => void
  onOpenLulus: () => void
}) {
  const queryClient = useQueryClient()
  const summaryQ = useQuery({
    queryKey: ['buku-summary'],
    queryFn: () => apiGet<SummaryResponse>('/buku-induk/summary'),
  })

  const data = summaryQ.data

  const nextYear = data ? `${Number(data.academicYear.split('/')[0]) + 1}/${Number(data.academicYear.split('/')[1]) + 1}` : ''

  /* ---- kelola mapel ---- */
  const { openWorkspace } = useAuthUI()
  const [addForm, setAddForm] = useState<{ name: string; category: string; number: string } | null>(null)
  const [addingSubject, setAddingSubject] = useState(false)
  const [editSubject, setEditSubject] = useState<SummaryResponse['subjects'][number] | null>(null)
  const [editName, setEditName] = useState('')
  const [editCategory, setEditCategory] = useState('wajib')
  const [deleteSubject, setDeleteSubject] = useState<SummaryResponse['subjects'][number] | null>(null)
  const [deletingSubject, setDeletingSubject] = useState(false)

  const invalidateSubjects = () => {
    queryClient.invalidateQueries({ queryKey: ['subjects'] })
    queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
    queryClient.invalidateQueries({ queryKey: ['grades'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  async function handleAddSubject() {
    if (!addForm) return
    const name = addForm.name.trim()
    const number = Number(addForm.number)
    if (!name) {
      toast.error('Nama mata pelajaran wajib diisi')
      return
    }
    if (!Number.isInteger(number) || number < 1 || number > 999) {
      toast.error('Nomor urut harus 1–999')
      return
    }
    setAddingSubject(true)
    try {
      await apiPost('/subjects', { name, category: addForm.category, number })
      toast.success('Mata pelajaran ditambahkan', { description: `${name} — TA ${data?.academicYear}` })
      setAddForm(null)
      invalidateSubjects()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menambah mapel')
    } finally {
      setAddingSubject(false)
    }
  }

  const [ordering, setOrdering] = useState(false)
  async function setNumber(id: number, number: number) {
    setOrdering(true)
    try {
      await apiPost('/subjects/reorder', { id, number })
      await queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
      invalidateSubjects()
      queryClient.invalidateQueries({ queryKey: ['student-detail'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah urutan')
    } finally {
      setOrdering(false)
    }
  }

  async function toggleLevel(s: SummaryResponse['subjects'][number], level: number) {
    const levels = s.levels.includes(level) ? s.levels.filter((n) => n !== level) : [...s.levels, level]
    try {
      await apiPatch(`/subjects/${s.id}`, { levels })
      invalidateSubjects()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    }
  }

  async function handleRenameSubject() {
    if (!editSubject) return
    const name = editName.trim()
    if (!name) {
      toast.error('Nama mata pelajaran wajib diisi')
      return
    }
    try {
      await apiPatch(`/subjects/${editSubject.id}`, { name, category: editCategory })
      toast.success('Mata pelajaran diperbarui', { description: `${editSubject.name} → ${name}` })
      setEditSubject(null)
      invalidateSubjects()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memperbarui mapel')
    }
  }

  async function handleDeleteSubject() {
    if (!deleteSubject) return
    setDeletingSubject(true)
    try {
      await apiDelete(`/subjects/${deleteSubject.id}`)
      toast.success('Dikeluarkan dari template', { description: deleteSubject.name })
      setDeleteSubject(null)
      invalidateSubjects()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus mapel')
    } finally {
      setDeletingSubject(false)
    }
  }

  if (summaryQ.isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-muted/70" />
          ))}
        </div>
        <div className="h-40 animate-pulse rounded-2xl bg-muted/70" />
      </div>
    )
  }

  if (summaryQ.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
        <p className="mt-2 text-sm font-semibold text-rose-800">Gagal memuat ringkasan</p>
        <Button variant="outline" size="sm" className="mt-3 rounded-xl" onClick={() => summaryQ.refetch()}>
          Coba lagi
        </Button>
      </div>
    )
  }

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      {/* Statistik utama */}
      <motion.div variants={item}>
        <StatRow
          items={[
            { label: 'Siswa Aktif', value: data.totalAktif, sub: `TA ${data.academicYear}`, icon: Users, chip: 'bg-blue-100 text-blue-700', onClick: onOpenStudents },
            { label: 'Aktif Laki-laki', value: data.aktifL, sub: 'siswa', icon: Mars, chip: 'bg-sky-100 text-sky-700', onClick: onOpenStudents },
            { label: 'Aktif Perempuan', value: data.aktifP, sub: 'siswa', icon: Venus, chip: 'bg-pink-100 text-pink-700', onClick: onOpenStudents },
            {
              label: `Lulusan ${data.lulusTahunLalu.year}`,
              value: data.lulusTahunLalu.count,
              sub: 'tahun sebelumnya',
              icon: GraduationCap,
              chip: 'bg-amber-100 text-amber-700',
              onClick: onOpenLulus,
            },
          ]}
        />
      </motion.div>

      {/* Info strip */}
      <motion.div variants={item} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <GraduationCap className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Total Seluruh Lulusan</p>
            <p className="text-lg font-bold leading-tight text-slate-900">{data.totalLulus}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <UserMinus className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Total Siswa Mutasi</p>
            <p className="text-lg font-bold leading-tight text-slate-900">{data.totalMutasi}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 shadow-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <CalendarClock className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-xs text-brand-700/80">Tahun Pelajaran Berjalan</p>
            <p className="text-lg font-bold leading-tight text-brand-800">
              {data.academicYear} <span className="text-sm font-medium">· Smt {data.semester}</span>
            </p>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* Per kelas */}
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm xl:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Siswa Aktif per Kelas</h2>
              <p className="text-xs text-muted-foreground">jumlah siswa berstatus aktif di tiap rombel</p>
            </div>
            <button onClick={onOpenStudents} className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700">
              Data Siswa <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {data.classes.map((c) => (
              <button
                key={c.id}
                onClick={onOpenStudents}
                className="group rounded-xl border border-border/70 bg-background/60 p-3 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-800">Kelas {c.name}</span>
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 group-hover:bg-white">
                    {c.studentCount}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{c.homeroomTeacher ?? '—'}</p>
              </button>
            ))}
          </div>
        </motion.div>

        {/* Mata pelajaran */}
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm xl:col-span-2">
          <div className="mb-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <BookOpen className="h-4 w-4 text-green-600" /> Mata Pelajaran
            </h2>
            <p className="text-xs text-muted-foreground">berlaku untuk TA {data.academicYear} — ketik nomor untuk mengatur urutan</p>
          </div>

          <Button
            size="sm"
            onClick={() =>
              setAddForm({ name: '', category: 'wajib', number: String(Math.max(0, ...data.subjects.map((s) => s.order)) + 1) })
            }
            className="mb-3 h-9 w-full gap-1 rounded-xl bg-green-600 text-white shadow-sm hover:bg-green-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Mata Pelajaran
          </Button>

          <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {data.subjects.map((s) => (
              <li
                key={s.id}
                className="group flex items-center gap-2.5 rounded-xl border border-border/60 bg-background/60 px-3 py-2"
              >
                <OrderNumber label={s.name} value={s.order} disabled={ordering} onCommit={(n) => setNumber(s.id, n)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{s.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {s.gradeCount} riwayat nilai · default di kelas:
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={s.levels.includes(n)}
                        aria-label={`${s.name} default di kelas ${n}`}
                        onClick={() => toggleLevel(s, n)}
                        className={`h-6 w-6 rounded-md border text-[11px] font-semibold ${
                          s.levels.includes(n) ? 'border-green-600 bg-green-600 text-white' : 'border-border text-slate-400'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setEditSubject(s)
                    setEditName(s.name)
                    setEditCategory(s.category)
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-slate-700"
                  title="Edit nama / kelompok"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setDeleteSubject(s)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                  title="Keluarkan dari template"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
            {!data.subjects.length && (
              <li className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Belum ada mata pelajaran untuk TA ini.
              </li>
            )}
          </ul>
        </motion.div>
      </div>

      {/* Petunjuk: lanjut TA kini ada di Pengaturan */}
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-sm">
            <Settings2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">
              {data.semester === '1' ? 'Akhir semester? Lanjutkan ke Semester 2' : `Akhir tahun ajaran? Lanjutkan ke TA ${nextYear}`}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Naik kelas & kelulusan kelas 6 kini dikelola lewat <b>Pengaturan</b> — dilengkapi konfirmasi ketik agar aman.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openWorkspace('settings')}
            className="h-9 shrink-0 gap-1.5 rounded-xl border-amber-300 bg-amber-50/60 text-amber-700 hover:bg-amber-50"
          >
            <Settings2 className="h-4 w-4" />
            Buka Pengaturan
          </Button>
        </div>
      </motion.div>

      {/* Dialog tambah mapel */}
      <Dialog open={!!addForm} onOpenChange={(v) => !v && setAddForm(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-sm rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Tambah Mata Pelajaran</DialogTitle>
          </DialogHeader>
          {addForm && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                handleAddSubject()
              }}
            >
              <label className="block text-xs font-semibold text-slate-600">
                Nama mata pelajaran
                <Input
                  autoFocus
                  maxLength={80}
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="cth. Pendidikan Pancasila"
                  className="mt-1 h-10 rounded-xl"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Kelompok
                <select
                  value={addForm.category}
                  onChange={(e) => setAddForm({ ...addForm, category: e.target.value })}
                  className="mt-1 block h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                >
                  <option value="wajib">Mata Pelajaran Wajib</option>
                  <option value="mulok">Muatan Lokal</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Nomor urut
                <Input
                  type="number"
                  min={1}
                  max={999}
                  value={addForm.number}
                  onChange={(e) => setAddForm({ ...addForm, number: e.target.value })}
                  className="mt-1 h-10 rounded-xl"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Bila nomor sudah dipakai, mapel lama pemilik nomor itu pindah ke urutan terakhir.
              </p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setAddForm(null)} className="h-9 rounded-xl">
                  Batal
                </Button>
                <Button type="submit" disabled={addingSubject} className="h-9 gap-1.5 rounded-xl bg-green-600 hover:bg-green-700">
                  {addingSubject && <Loader2 className="h-4 w-4 animate-spin" />}
                  Tambah
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog edit mapel */}
      <Dialog open={!!editSubject} onOpenChange={(v) => !v && setEditSubject(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-sm rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Edit Mata Pelajaran</DialogTitle>
          </DialogHeader>
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRenameSubject()}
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
          <div className="mt-1 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditSubject(null)} className="h-9 rounded-xl">
              Batal
            </Button>
            <Button onClick={handleRenameSubject} className="h-9 rounded-xl bg-brand-600 hover:bg-brand-700">
              Simpan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus mapel */}
      <ConfirmDialog
        open={!!deleteSubject}
        onOpenChange={(v) => !v && setDeleteSubject(null)}
        title={`Keluarkan ${deleteSubject?.name ?? ''} dari template?`}
        confirmLabel="Ya, keluarkan"
        desc="Nilai dan TP yang sudah diinput tidak dihapus. Kelas yang sudah memakainya tetap punya mapel ini; melepasnya dilakukan lewat menu Nilai."
        loading={deletingSubject}
        onConfirm={handleDeleteSubject}
      />

    </motion.div>
  )
}
