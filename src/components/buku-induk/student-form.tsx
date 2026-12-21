'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Loader2, UserRound, AlertTriangle, Trash2, Camera, ImageIcon,
  Baby, UsersRound, TrendingUp, DoorOpen, Trophy,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api'
import { fileToDataUrl } from '@/lib/photo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { BukuStudent, StudentDetail, ProgressRow } from '@/components/buku-induk/types'

interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

interface SubjectItem {
  id: number
  name: string
  academicYear: string
  order: number
}

const AGAMA_OPTIONS = ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu']
const PENDIDIKAN_OPTIONS = ['Tidak Sekolah', 'SD', 'SMP', 'SMA', 'SMK', 'D1', 'D2', 'D3', 'S1', 'S2', 'S3']

const EMPTY_FORM = {
  // A — keterangan siswa
  name: '', nis: '', nisn: '', gender: 'L', classId: '',
  birthPlace: '', birthDate: '', religion: '', nationality: 'WNI',
  siblings: '', address: '',
  // B — orang tua / wali
  fatherName: '', fatherEducation: '', fatherAddress: '',
  motherName: '', motherEducation: '', motherAddress: '',
  guardianName: '', guardianRelation: '', guardianEducation: '', guardianJob: '',
  parentPhone: '',
  // C — perkembangan siswa
  entryType: 'baru', // 'baru' (menjadi siswa kelas I) | 'pindahan'
  prevOrigin: 'TK', prevSchoolName: '', prevSchoolAddress: '',
  prevTransferSchool: '', prevTransferClass: '', entryDate: '', entryClass: '',
  // D — meninggalkan sekolah
  status: 'Aktif',
  graduateYear: '', nextSchool: '',
  transferYear: '', transferSchool: '',
  transferFromClass: '', transferAcceptDate: '', transferAcceptClass: '',
  // E — nilai ijazah
  ijazahNumber: '',
}

type StudentForm = typeof EMPTY_FORM

/** Baris kemajuan kelas (seksi E) — selalu 6 tingkat */
type ProgressState = { classLevel: number; academicYear: string; result: string; decisionDate: string }

const EMPTY_PROGRESS: ProgressState[] = [1, 2, 3, 4, 5, 6].map((level) => ({
  classLevel: level,
  academicYear: '',
  result: '',
  decisionDate: '',
}))

/** opsi hasil per tingkat: kelas 1–5 naik/tinggal, kelas 6 lulus/tidak lulus */
function resultOptions(level: number): { value: string; label: string }[] {
  return level === 6
    ? [
        { value: 'lulus', label: 'Lulus' },
        { value: 'tidak-lulus', label: 'Tidak Lulus' },
      ]
    : [
        { value: 'naik', label: 'Naik' },
        { value: 'tinggal', label: 'Tidak Naik' },
      ]
}

/**
 * Form tambah/edit siswa Buku Induk — mengikuti formulir resmi:
 * A. Keterangan Siswa · B. Orang Tua/Wali · C. Perkembangan Siswa ·
 * D. Meninggalkan Sekolah · E. Prestasi (kemajuan kelas & nilai ijazah).
 */
export function StudentFormDialog({
  open,
  onOpenChange,
  editing,
  onClose,
  onDeleted,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  editing: (BukuStudent & Partial<StudentDetail>) | null
  onClose: () => void
  onDeleted: () => void
}) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<StudentForm>(EMPTY_FORM)
  const [progress, setProgress] = useState<ProgressState[]>(EMPTY_PROGRESS)
  const [ijazahScores, setIjazahScores] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [deleteText, setDeleteText] = useState('')
  const [deleting, setDeleting] = useState(false)
  /* pas foto: null = tidak ada; photoDirty = berubah dari data server */
  const [photo, setPhoto] = useState<string | null>(null)
  const [photoDirty, setPhotoDirty] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const classesQ = useQuery({ queryKey: ['classes'], queryFn: () => apiGet<ClassItem[]>('/classes') })
  const subjectsQ = useQuery({ queryKey: ['subjects'], queryFn: () => apiGet<SubjectItem[]>('/subjects') })

  useEffect(() => {
    if (!open) return
    setDeleteText('')
    setPhoto(editing?.photo ?? null)
    setPhotoDirty(false)
    if (editing) {
      setForm({
        name: editing.name,
        nis: editing.nis,
        nisn: editing.nisn ?? '',
        gender: editing.gender,
        classId: editing.classId ? String(editing.classId) : '',
        birthPlace: editing.birthPlace ?? '',
        birthDate: editing.birthDate ?? '',
        religion: editing.religion ?? '',
        nationality: editing.nationality ?? 'WNI',
        siblings: editing.siblings != null ? String(editing.siblings) : '',
        address: editing.address ?? '',
        fatherName: editing.fatherName ?? '',
        fatherEducation: editing.fatherEducation ?? '',
        fatherAddress: editing.fatherAddress ?? '',
        motherName: editing.motherName ?? '',
        motherEducation: editing.motherEducation ?? '',
        motherAddress: editing.motherAddress ?? '',
        guardianName: editing.guardianName ?? '',
        guardianRelation: editing.guardianRelation ?? '',
        guardianEducation: editing.guardianEducation ?? '',
        guardianJob: editing.guardianJob ?? '',
        parentPhone: editing.parentPhone ?? '',
        entryType: editing.entryType === 'pindahan' ? 'pindahan' : 'baru',
        prevOrigin: editing.prevOrigin ?? 'TK',
        prevSchoolName: editing.prevSchoolName ?? '',
        prevSchoolAddress: editing.prevSchoolAddress ?? '',
        prevTransferSchool: editing.prevTransferSchool ?? '',
        prevTransferClass: editing.prevTransferClass != null ? String(editing.prevTransferClass) : '',
        entryDate: editing.entryDate ?? '',
        entryClass: editing.entryClass != null ? String(editing.entryClass) : '',
        status: editing.status === 'Lulus' ? 'Lulus' : editing.status === 'Aktif' ? 'Aktif' : 'Mutasi',
        graduateYear: editing.graduateYear ? String(editing.graduateYear) : '',
        nextSchool: editing.nextSchool ?? '',
        transferYear: editing.transferYear ? String(editing.transferYear) : '',
        transferSchool: editing.transferSchool ?? '',
        transferFromClass: editing.transferFromClass != null ? String(editing.transferFromClass) : '',
        transferAcceptDate: editing.transferAcceptDate ?? '',
        transferAcceptClass: editing.transferAcceptClass != null ? String(editing.transferAcceptClass) : '',
        ijazahNumber: editing.ijazahNumber ?? '',
      })
      // kemajuan kelas dari data server
      const byLevel = new Map<number, ProgressRow>(
        (editing.classProgress ?? []).map((p) => [p.classLevel, p])
      )
      setProgress(
        EMPTY_PROGRESS.map((p) => {
          const row = byLevel.get(p.classLevel)
          return row
            ? {
                classLevel: p.classLevel,
                academicYear: row.academicYear ?? '',
                result: row.result ?? '',
                decisionDate: row.decisionDate ?? '',
              }
            : p
        })
      )
      // nilai ijazah (JSON mapel → skor)
      try {
        const parsed = editing.ijazahScores ? (JSON.parse(editing.ijazahScores) as Record<string, unknown>) : {}
        const clean: Record<string, string> = {}
        for (const [k, v] of Object.entries(parsed)) {
          if (v !== null && v !== undefined && v !== '') clean[k] = String(v)
        }
        setIjazahScores(clean)
      } catch {
        setIjazahScores({})
      }
    } else {
      setForm(EMPTY_FORM)
      setProgress(EMPTY_PROGRESS)
      setIjazahScores({})
    }
  }, [open, editing])

  function set<K extends keyof StudentForm>(key: K, value: StudentForm[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function setProgressRow(level: number, patch: Partial<ProgressState>) {
    setProgress((rows) => rows.map((r) => (r.classLevel === level ? { ...r, ...patch } : r)))
  }

  async function handlePickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPhotoBusy(true)
    try {
      // pas foto 3×4: crop tengah ke rasio 3:4 lalu kompres
      const dataUrl = await fileToDataUrl(file, { maxSize: 480, quality: 0.85, cropAspect: 3 / 4 })
      setPhoto(dataUrl)
      setPhotoDirty(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses foto')
    } finally {
      setPhotoBusy(false)
    }
  }

  /** Isi otomatis nilai ijazah dari riwayat Kelas 6 · Semester 2 */
  function prefillIjazahFromHistory() {
    const detail = editing as StudentDetail | null
    if (!detail?.gradeRecords?.length) {
      toast.info('Belum ada riwayat nilai Kelas 6 Semester 2')
      return
    }
    const rows = detail.gradeRecords.filter((g) => g.classLevel === 6 && g.semester === 2 && g.score != null)
    if (!rows.length) {
      toast.info('Belum ada riwayat nilai Kelas 6 Semester 2')
      return
    }
    setIjazahScores((prev) => {
      const next = { ...prev }
      for (const r of rows) next[r.subject.name] = String(r.score)
      return next
    })
    toast.success(`Terisi otomatis ${rows.length} mapel dari Kelas 6 · Semester 2`)
  }

  const ijazahStats = (() => {
    const values = Object.values(ijazahScores)
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n))
    const jml = values.reduce((a, b) => a + b, 0)
    const rata = values.length ? jml / values.length : 0
    return { count: values.length, jml, rata }
  })()

  async function handleSave() {
    if (!form.name.trim() || !form.nis.trim()) {
      toast.error('Nama dan NIS wajib diisi')
      return
    }
    if (!form.gender) {
      toast.error('Jenis kelamin wajib dipilih')
      return
    }
    if (form.status === 'Aktif' && !form.classId) {
      toast.error('Siswa aktif wajib memiliki kelas')
      return
    }
    setSaving(true)
    try {
      const scoresClean: Record<string, number> = {}
      for (const [k, v] of Object.entries(ijazahScores)) {
        const n = Number(v)
        if (v !== '' && Number.isFinite(n)) scoresClean[k] = n
      }
      const payload = {
        name: form.name.trim(),
        nis: form.nis.trim(),
        nisn: form.nisn.trim() || null,
        gender: form.gender,
        classId: form.classId ? Number(form.classId) : null,
        birthPlace: form.birthPlace.trim() || null,
        birthDate: form.birthDate || null,
        religion: form.religion || null,
        nationality: form.nationality || null,
        siblings: form.siblings !== '' ? Number(form.siblings) : null,
        address: form.address.trim() || null,
        fatherName: form.fatherName.trim() || null,
        fatherEducation: form.fatherEducation.trim() || null,
        fatherAddress: form.fatherAddress.trim() || null,
        motherName: form.motherName.trim() || null,
        motherEducation: form.motherEducation.trim() || null,
        motherAddress: form.motherAddress.trim() || null,
        guardianName: form.guardianName.trim() || null,
        guardianRelation: form.guardianRelation.trim() || null,
        guardianEducation: form.guardianEducation.trim() || null,
        guardianJob: form.guardianJob.trim() || null,
        parentPhone: form.parentPhone.trim() || null,
        entryType: form.entryType,
        prevOrigin: form.entryType === 'baru' ? form.prevOrigin : null,
        prevSchoolName: form.entryType === 'baru' ? form.prevSchoolName.trim() || null : null,
        prevSchoolAddress: form.entryType === 'baru' ? form.prevSchoolAddress.trim() || null : null,
        prevTransferSchool: form.entryType === 'pindahan' ? form.prevTransferSchool.trim() || null : null,
        prevTransferClass: form.entryType === 'pindahan' && form.prevTransferClass ? Number(form.prevTransferClass) : null,
        entryDate: form.entryDate || null,
        entryClass: form.entryClass ? Number(form.entryClass) : null,
        status: form.status,
        graduateYear: form.status === 'Lulus' && form.graduateYear ? Number(form.graduateYear) : null,
        nextSchool: form.status === 'Lulus' ? form.nextSchool.trim() || null : null,
        transferYear: form.status === 'Mutasi' && form.transferYear ? Number(form.transferYear) : null,
        transferSchool: form.status === 'Mutasi' ? form.transferSchool.trim() || null : null,
        transferFromClass: form.status === 'Mutasi' && form.transferFromClass ? Number(form.transferFromClass) : null,
        transferAcceptDate: form.status === 'Mutasi' ? form.transferAcceptDate || null : null,
        transferAcceptClass: form.status === 'Mutasi' && form.transferAcceptClass ? Number(form.transferAcceptClass) : null,
        // seksi E — kemajuan kelas & nilai ijazah
        classProgress: progress.map((p) => ({
          classLevel: p.classLevel,
          academicYear: p.academicYear.trim() || null,
          result: p.result || null,
          decisionDate: p.decisionDate || null,
        })),
        ijazahNumber: form.ijazahNumber.trim() || null,
        ijazahScores: Object.keys(scoresClean).length ? JSON.stringify(scoresClean) : null,
        // pas foto dikirim hanya bila berubah (string kosong = hapus)
        ...(photoDirty ? { photo: photo ?? '' } : {}),
      }
      const clsName = classesQ.data?.find((c) => String(c.id) === form.classId)?.name
      if (editing) {
        await apiPatch(`/students/${editing.id}`, payload)
        toast.success('Data siswa diperbarui', {
          description: `${form.name}${clsName ? ` — kelas ${clsName}` : ''}`,
        })
      } else {
        await apiPost('/students', payload)
        toast.success('Siswa baru ditambahkan', {
          description: `${form.name} tercatat di Buku Induk`,
        })
      }
      onClose()
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['student-detail'] })
      queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
      queryClient.invalidateQueries({ queryKey: ['student-years'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['classes'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!editing) return
    if (deleteText !== 'HAPUS') return // jangan hapus sebelum teks cocok
    setDeleting(true)
    try {
      await apiDelete(`/students/${editing.id}`)
      toast.success('Data siswa dihapus', {
        description: `${editing.name} beserta seluruh riwayatnya dihapus permanen.`,
      })
      onDeleted()
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['buku-summary'] })
      queryClient.invalidateQueries({ queryKey: ['student-years'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['classes'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[93vh] max-w-3xl overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <UserRound className="h-4.5 w-4.5" />
            </span>
            {editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
            <span className="ml-1 hidden text-xs font-normal text-muted-foreground sm:inline">
              — Formulir Buku Induk A–E
            </span>
          </DialogTitle>
        </DialogHeader>

        <datalist id="pendidikan-options">
          {PENDIDIKAN_OPTIONS.map((o) => <option key={o} value={o} />)}
        </datalist>

        <div className="space-y-5">
          {/* ================= A. KETERANGAN SISWA ================= */}
          <Section letter="A" title="Keterangan Siswa" icon={Baby}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Pas foto 3×4 */}
              <div className="sm:col-span-2">
                <Label className="text-xs font-medium text-slate-600">Pas Foto (3×4)</Label>
                <div className="mt-1.5 flex items-start gap-4 rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePickPhoto}
                    aria-label="Pilih file pas foto"
                  />
                  <div className="flex h-28 w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-white">
                    {photo ? (
                      <img src={photo} alt={`Pas foto ${form.name || 'siswa'}`} className="h-full w-full object-cover" />
                    ) : photoBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
                    ) : (
                      <span className="flex flex-col items-center gap-1 text-slate-300">
                        <ImageIcon className="h-6 w-6" />
                        <span className="text-[10px] font-medium">3×4</span>
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Tampil di formulir PDF Buku Induk (seksi A). Otomatis dipotong rasio 3:4 & dikompres.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={photoBusy}
                        className="h-8 gap-1.5 rounded-lg"
                      >
                        {photoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                        {photo ? 'Ganti Foto' : 'Unggah Foto'}
                      </Button>
                      {photo && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPhoto(null)
                            setPhotoDirty(true)
                          }}
                          className="h-8 gap-1.5 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus Foto
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <Field label="1. Nama Siswa *" className="sm:col-span-2">
                <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Nama lengkap siswa" className="h-10 rounded-xl" />
              </Field>
              <Field label="Nomor Induk Siswa (NIS) *">
                <Input value={form.nis} onChange={(e) => set('nis', e.target.value)} placeholder="cth. 2025008" className="h-10 rounded-xl" />
              </Field>
              <Field label="NISN">
                <Input value={form.nisn} onChange={(e) => set('nisn', e.target.value)} placeholder="10 digit (bila ada)" className="h-10 rounded-xl" />
              </Field>
              <Field label="2. Jenis Kelamin *">
                <Select value={form.gender} onValueChange={(v) => set('gender', v)}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="L">Laki-laki</SelectItem>
                    <SelectItem value="P">Perempuan</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Kelas (operasional)">
                <Select value={form.classId} onValueChange={(v) => set('classId', v === '__none__' ? '' : v)}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder={form.status === 'Aktif' ? 'Pilih kelas *' : 'Tanpa kelas'} /></SelectTrigger>
                  <SelectContent>
                    {form.status !== 'Aktif' && <SelectItem value="__none__">— Tanpa kelas —</SelectItem>}
                    {classesQ.data?.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>Kelas {c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="3. Tempat Lahir">
                <Input value={form.birthPlace} onChange={(e) => set('birthPlace', e.target.value)} placeholder="cth. Bandung" className="h-10 rounded-xl" />
              </Field>
              <Field label="Tanggal Lahir">
                <Input type="date" value={form.birthDate} onChange={(e) => set('birthDate', e.target.value)} className="h-10 rounded-xl" />
              </Field>
              <Field label="4. Agama">
                <Select value={form.religion || undefined} onValueChange={(v) => set('religion', v)}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Pilih agama" /></SelectTrigger>
                  <SelectContent>
                    {AGAMA_OPTIONS.map((a) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="5. Kewarganegaraan">
                <Select value={form.nationality} onValueChange={(v) => set('nationality', v)}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WNI">WNI</SelectItem>
                    <SelectItem value="WNA">WNA</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="6. Jumlah Saudara">
                <Input
                  type="number" min={0} max={30}
                  value={form.siblings}
                  onChange={(e) => set('siblings', e.target.value)}
                  placeholder="cth. 2"
                  className="h-10 rounded-xl"
                />
              </Field>
              <div className="hidden sm:block" />
              <Field label="7. Alamat Tempat Tinggal" className="sm:col-span-2">
                <Textarea value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Alamat tempat tinggal" className="min-h-[64px] rounded-xl" />
              </Field>
            </div>
          </Section>

          {/* ================= B. ORANG TUA / WALI ================= */}
          <Section letter="B" title="Keterangan Orang Tua / Wali Siswa" icon={UsersRound}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">1. Orang Tua Kandung</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="a. Nama Ayah" className="sm:col-span-2">
                <Input value={form.fatherName} onChange={(e) => set('fatherName', e.target.value)} placeholder="nama ayah kandung" className="h-10 rounded-xl" />
              </Field>
              <Field label="Pendidikan Terakhir (Ayah)">
                <Input
                  list="pendidikan-options"
                  value={form.fatherEducation}
                  onChange={(e) => set('fatherEducation', e.target.value)}
                  placeholder="cth. SMA"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Alamat (Ayah)">
                <Input value={form.fatherAddress} onChange={(e) => set('fatherAddress', e.target.value)} placeholder="alamat ayah" className="h-10 rounded-xl" />
              </Field>
              <Field label="b. Nama Ibu" className="sm:col-span-2">
                <Input value={form.motherName} onChange={(e) => set('motherName', e.target.value)} placeholder="nama ibu kandung" className="h-10 rounded-xl" />
              </Field>
              <Field label="Pendidikan Terakhir (Ibu)">
                <Input
                  list="pendidikan-options"
                  value={form.motherEducation}
                  onChange={(e) => set('motherEducation', e.target.value)}
                  placeholder="cth. SMP"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Alamat (Ibu)">
                <Input value={form.motherAddress} onChange={(e) => set('motherAddress', e.target.value)} placeholder="alamat ibu" className="h-10 rounded-xl" />
              </Field>
            </div>

            <p className="mb-3 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">2. Wali Siswa (jika ada)</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="a. Nama Wali">
                <Input value={form.guardianName} onChange={(e) => set('guardianName', e.target.value)} placeholder="bila siswa dititipkan ke wali" className="h-10 rounded-xl" />
              </Field>
              <Field label="b. Hubungan Keluarga">
                <Input value={form.guardianRelation} onChange={(e) => set('guardianRelation', e.target.value)} placeholder="cth. Paman / Kakek / Om" className="h-10 rounded-xl" />
              </Field>
              <Field label="c. Pendidikan Terakhir (Wali)">
                <Input
                  list="pendidikan-options"
                  value={form.guardianEducation}
                  onChange={(e) => set('guardianEducation', e.target.value)}
                  placeholder="cth. S1"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="d. Pekerjaan Wali">
                <Input value={form.guardianJob} onChange={(e) => set('guardianJob', e.target.value)} placeholder="cth. Petani" className="h-10 rounded-xl" />
              </Field>
              <Field label="Telepon Orang Tua / Wali" className="sm:col-span-2">
                <Input value={form.parentPhone} onChange={(e) => set('parentPhone', e.target.value)} placeholder="08xxxxxxxxxx" className="h-10 rounded-xl" />
              </Field>
            </div>
          </Section>

          {/* ================= C. PERKEMBANGAN SISWA ================= */}
          <Section letter="C" title="Perkembangan Siswa" icon={TrendingUp}>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">1. Pendidikan Sebelumnya</p>
            <div className="mb-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => set('entryType', 'baru')}
                className={cn(
                  'h-9 rounded-xl px-3.5 text-xs font-semibold transition-all',
                  form.entryType === 'baru'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                    : 'border border-border bg-background text-slate-600 hover:bg-muted'
                )}
              >
                a. Menjadi siswa kelas I
              </button>
              <button
                type="button"
                onClick={() => set('entryType', 'pindahan')}
                className={cn(
                  'h-9 rounded-xl px-3.5 text-xs font-semibold transition-all',
                  form.entryType === 'pindahan'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                    : 'border border-border bg-background text-slate-600 hover:bg-muted'
                )}
              >
                b. Pindahan dari sekolah lain
              </button>
            </div>

            {form.entryType === 'baru' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="a.1. Asal Siswa">
                  <Select value={form.prevOrigin} onValueChange={(v) => set('prevOrigin', v)}>
                    <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Rumah tangga">Rumah tangga</SelectItem>
                      <SelectItem value="TK">TK</SelectItem>
                      <SelectItem value="Play Group">Play Group</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <div className="hidden sm:block" />
                <Field label="a.2. Nama TK">
                  <Input value={form.prevSchoolName} onChange={(e) => set('prevSchoolName', e.target.value)} placeholder="nama TK / play group" className="h-10 rounded-xl" />
                </Field>
                <Field label="a.3. Alamat TK">
                  <Input value={form.prevSchoolAddress} onChange={(e) => set('prevSchoolAddress', e.target.value)} placeholder="alamat TK" className="h-10 rounded-xl" />
                </Field>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="b.1. Nama Sekolah Asal" className="sm:col-span-2">
                  <Input value={form.prevTransferSchool} onChange={(e) => set('prevTransferSchool', e.target.value)} placeholder="sekolah sebelum pindah" className="h-10 rounded-xl" />
                </Field>
                <Field label="b.2. Dari Kelas">
                  <Select value={form.prevTransferClass || undefined} onValueChange={(v) => set('prevTransferClass', v)}>
                    <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Pilih kelas" /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6].map((l) => (
                        <SelectItem key={l} value={String(l)}>Kelas {l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Diterima di kelas">
                  <Select value={form.entryClass || undefined} onValueChange={(v) => set('entryClass', v)}>
                    <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Diterima di kelas" /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6].map((l) => (
                        <SelectItem key={l} value={String(l)}>Kelas {l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="b.3. Diterima Tanggal" className="sm:col-span-2">
                  <Input type="date" value={form.entryDate} onChange={(e) => set('entryDate', e.target.value)} className="h-10 rounded-xl" />
                </Field>
              </div>
            )}
          </Section>

          {/* ================= D. MENINGGALKAN SEKOLAH ================= */}
          <Section letter="D" title="Meninggalkan Sekolah" icon={DoorOpen}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Status Siswa">
                <Select value={form.status} onValueChange={(v) => set('status', v)}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Aktif">Aktif (masih sekolah)</SelectItem>
                    <SelectItem value="Lulus">Lulus</SelectItem>
                    <SelectItem value="Mutasi">Pindah ke sekolah lain</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            {form.status === 'Lulus' && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">1. Tamat Belajar</p>
                <Field label="a. Tahun">
                  <Input type="number" min={1990} max={2100} value={form.graduateYear} onChange={(e) => set('graduateYear', e.target.value)} placeholder="cth. 2025" className="h-10 rounded-xl" />
                </Field>
                <Field label="b. Melanjutkan ke Sekolah">
                  <Input value={form.nextSchool} onChange={(e) => set('nextSchool', e.target.value)} placeholder="cth. SMP Negeri 1 Bandung" className="h-10 rounded-xl" />
                </Field>
              </div>
            )}

            {form.status === 'Mutasi' && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">2. Pindah ke sekolah lain</p>
                <Field label="a. Nama Sekolah Tujuan">
                  <Input value={form.transferSchool} onChange={(e) => set('transferSchool', e.target.value)} placeholder="cth. SDN 45 Bandung" className="h-10 rounded-xl" />
                </Field>
                <Field label="Tahun Pindah">
                  <Input type="number" min={1990} max={2100} value={form.transferYear} onChange={(e) => set('transferYear', e.target.value)} placeholder="cth. 2025" className="h-10 rounded-xl" />
                </Field>
                <Field label="b. Dari Kelas">
                  <Select value={form.transferFromClass || undefined} onValueChange={(v) => set('transferFromClass', v)}>
                    <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Kelas saat pindah" /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6].map((l) => (
                        <SelectItem key={l} value={String(l)}>Kelas {l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="c. Diterima Tanggal (di sekolah baru)">
                  <Input type="date" value={form.transferAcceptDate} onChange={(e) => set('transferAcceptDate', e.target.value)} className="h-10 rounded-xl" />
                </Field>
                <Field label="Diterima di kelas (sekolah baru)">
                  <Select value={form.transferAcceptClass || undefined} onValueChange={(v) => set('transferAcceptClass', v)}>
                    <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Kelas di sekolah baru" /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6].map((l) => (
                        <SelectItem key={l} value={String(l)}>Kelas {l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            )}
          </Section>

          {/* ================= E. PRESTASI SISWA ================= */}
          <Section letter="E" title="Prestasi Siswa" icon={Trophy}>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              1. Kemajuan Kelas (naik kelas / lulus)
            </p>
            <div className="overflow-hidden rounded-xl border border-border/70">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left">
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Kelas</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tahun Pelajaran</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Hasil</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {progress.map((p) => (
                    <tr key={p.classLevel}>
                      <td className="px-3 py-2">
                        <Badge variant="secondary" className="rounded-lg bg-blue-50 text-blue-700">Kelas {p.classLevel}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          value={p.academicYear}
                          onChange={(e) => setProgressRow(p.classLevel, { academicYear: e.target.value })}
                          placeholder="2020/2021"
                          className="h-9 rounded-lg font-mono text-xs"
                          aria-label={`Tahun pelajaran kelas ${p.classLevel}`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Select value={p.result || undefined} onValueChange={(v) => setProgressRow(p.classLevel, { result: v })}>
                          <SelectTrigger className="h-9 rounded-lg text-xs"><SelectValue placeholder="—" /></SelectTrigger>
                          <SelectContent>
                            {resultOptions(p.classLevel).map((o) => (
                              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="date"
                          value={p.decisionDate}
                          onChange={(e) => setProgressRow(p.classLevel, { decisionDate: e.target.value })}
                          className="h-9 rounded-lg text-xs"
                          aria-label={`Tanggal keputusan kelas ${p.classLevel}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Nilai per semester diimpor lewat tab Import Excel / modul Nilai — otomatis tampil di tabel prestasi PDF.
            </p>

            <p className="mb-2.5 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">2. Nilai Ijazah</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="No. Ijazah">
                <Input value={form.ijazahNumber} onChange={(e) => set('ijazahNumber', e.target.value)} placeholder="nomor ijazah" className="h-10 rounded-xl" />
              </Field>
              <div className="flex items-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={prefillIjazahFromHistory}
                  className="h-10 gap-1.5 rounded-xl border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                >
                  Ambil dari Kelas 6 · Smt 2
                </Button>
                {ijazahStats.count > 0 && (
                  <Badge className="h-10 gap-1.5 rounded-xl border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700">
                    Jml {ijazahStats.jml.toFixed(1)} · Rata {ijazahStats.rata.toFixed(1)}
                  </Badge>
                )}
              </div>
            </div>
            {subjectsQ.data?.length ? (
              <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2.5 rounded-2xl border border-border/70 bg-muted/30 p-3.5 sm:grid-cols-3">
                {subjectsQ.data.map((sub) => (
                  <div key={sub.id} className="space-y-1">
                    <Label className="text-[11px] font-medium text-slate-600">{sub.name}</Label>
                    <Input
                      type="number" min={0} max={100} step="0.5"
                      value={ijazahScores[sub.name] ?? ''}
                      onChange={(e) =>
                        setIjazahScores((prev) => {
                          const next = { ...prev }
                          if (e.target.value === '') delete next[sub.name]
                          else next[sub.name] = e.target.value
                          return next
                        })
                      }
                      placeholder="—"
                      className="h-9 rounded-lg text-sm"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                Belum ada mata pelajaran — tambahkan dulu di modul Nilai (Daftar Mapel).
              </p>
            )}
          </Section>
        </div>

        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} className="h-10 rounded-xl">
            Batal
          </Button>
          <Button onClick={handleSave} disabled={saving} className="h-10 gap-1.5 rounded-xl bg-green-600 hover:bg-green-700">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editing ? 'Simpan Perubahan' : 'Tambah Siswa'}
          </Button>
        </div>

        {/* Zona hapus — hanya saat edit, di dalam area edit data siswa */}
        {editing && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-rose-800">
              <AlertTriangle className="h-4 w-4" /> Hapus Siswa Permanen
            </p>
            <p className="mt-1 text-xs leading-relaxed text-rose-700/80">
              Menghapus {editing.name} sekaligus menghapus seluruh riwayat nilai, kehadiran, tabungan, dan peminjaman
              bukunya. Ketik <b className="font-mono">HAPUS</b> pada kolom di bawah untuk mengonfirmasi — data tidak
              dapat dikembalikan.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value.toUpperCase())}
                placeholder="Ketik HAPUS di sini"
                className="h-10 rounded-xl border-rose-200 bg-white font-mono tracking-widest"
                aria-label="Ketik HAPUS untuk konfirmasi"
              />
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteText !== 'HAPUS' || deleting}
                className="h-10 shrink-0 gap-1.5 rounded-xl"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Hapus Siswa
              </Button>
            </div>
            {deleteText !== '' && deleteText !== 'HAPUS' && (
              <p className="mt-1.5 text-[11px] font-medium text-rose-600">
                Konfirmasi belum cocok — ketik &quot;HAPUS&quot; selengkapnya untuk mengaktifkan penghapusan.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Header seksi formulir: huruf A–E dalam badge biru + judul + garis */
function Section({
  letter,
  title,
  icon: Icon,
  children,
}: {
  letter: string
  title: string
  icon: React.ElementType
  children: React.ReactNode
}) {
  return (
    <section aria-label={`Seksi ${letter}. ${title}`}>
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white shadow-sm">
          {letter}
        </span>
        <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
          <Icon className="h-4 w-4 text-blue-600" />
          {title}
        </h3>
        <span className="h-px flex-1 bg-gradient-to-r from-blue-200 to-transparent" />
      </div>
      {children}
    </section>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-xs font-medium text-slate-600">{label}</Label>
      {children}
    </div>
  )
}
