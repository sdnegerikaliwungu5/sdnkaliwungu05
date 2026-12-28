'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { ImagePlus, Printer, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  PIAGAM_CSS,
  PIAGAM_PRINT_CSS,
  PIAGAM_TEMPLATES,
  PiagamPage,
  type PiagamData,
  type PiagamStudent,
  type PiagamTemplate,
} from './piagam-document'
import type { ReportResponse } from './types'

/** pengaturan piagam disimpan di browser ini saja, tidak masuk database */
const STORE = 'lahseko.piagam'
const IMAGE_STORE = 'lahseko.piagam.latar'

interface Prefs {
  template: PiagamTemplate
  top: number
  place: string | null
  motivation: string
}

const DEFAULTS: Prefs = {
  template: 'biru',
  top: 54,
  place: null,
  motivation: 'Semoga prestasi yang diraih menjadi motivasi untuk meraih kesuksesan di masa yang akan datang.',
}

function load(): { prefs: Prefs; image: string } {
  try {
    return {
      prefs: { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') },
      image: localStorage.getItem(IMAGE_STORE) ?? '',
    }
  } catch {
    return { prefs: DEFAULTS, image: '' }
  }
}

/** perkecil gambar agar muat di penyimpanan browser */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

interface KopSettings {
  name: string
  npsn: string | null
  email: string | null
  address: string | null
  district: string | null
  city: string | null
  kopLine1: string | null
  kopLine2: string | null
  kopLine3: string | null
  kopAddress: string | null
  kopContact: string | null
}

export function PiagamDialog({
  open,
  onOpenChange,
  data,
  students,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  data: ReportResponse
  /** murid berperingkat, urut dari peringkat pertama */
  students: PiagamStudent[]
}) {
  const [stored, setStored] = useState(load)
  const { prefs, image } = stored
  const [picked, setPicked] = useState<number[] | null>(null)
  const [printing, setPrinting] = useState(false)
  const settingsQ = useQuery({ queryKey: ['school'], queryFn: () => apiGet<KopSettings>('/settings'), enabled: open })
  const school = settingsQ.data

  function setPrefs(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch }
    setStored({ prefs: next, image })
    try {
      localStorage.setItem(STORE, JSON.stringify(next))
    } catch {
      // penyimpanan browser penuh/diblokir: pilihan tetap berlaku sampai halaman ditutup
    }
  }

  async function upload(file: File) {
    try {
      const url = await shrink(file)
      setStored({ prefs: { ...prefs, template: 'sendiri' }, image: url })
      try {
        localStorage.setItem(IMAGE_STORE, url)
        localStorage.setItem(STORE, JSON.stringify({ ...prefs, template: 'sendiri' }))
      } catch {
        toast.warning('Latar dipakai sekarang, tetapi tidak muat disimpan di browser')
      }
    } catch {
      toast.error('Gambar tidak bisa dibaca. Gunakan JPG atau PNG.')
    }
  }

  function removeImage() {
    try {
      localStorage.removeItem(IMAGE_STORE)
    } catch {
      // diabaikan
    }
    setStored({ prefs: { ...prefs, template: 'biru', top: 54 }, image: '' })
  }

  // bawaan: tiga besar
  const selected = students.filter((s) => (picked ? picked.includes(s.id) : s.rank <= 3))
  const place = prefs.place ?? (data.school?.city || data.school?.district || '').replace(/^(Kota|Kabupaten|Kab\.|Kecamatan|Kec\.)\s+/i, '')

  const doc: PiagamData = {
    kop: {
      line1: school?.kopLine1 || (school?.city ? `Pemerintah ${school.city}` : ''),
      line2: school?.kopLine2 || 'Dinas Pendidikan dan Kebudayaan',
      line3: school?.kopLine3 || school?.name || data.school?.name || 'Sekolah',
      address: school?.kopAddress || [school?.address, school?.district, school?.city].filter(Boolean).join(', '),
      contact:
        school?.kopContact ||
        [school?.npsn && `NPSN: ${school.npsn}`, school?.email && `Email: ${school.email}`].filter(Boolean).join(' | '),
    },
    className: data.classroom.name,
    semester: data.semester,
    academicYear: data.academicYear,
    period: data.period,
    place,
    date: formatDateID(data.raporDate || new Date()),
    principal: data.school?.principal ?? '',
    principalNip: data.school?.principalNip ?? '',
    teacher: data.classroom.homeroomTeacher !== '-' ? data.classroom.homeroomTeacher : '',
    teacherNip: data.classroom.homeroomNip ?? '',
    motivation: prefs.motivation,
  }

  useEffect(() => {
    if (!printing) return
    let cancelled = false
    // tunggu huruf & gambar latar siap sebelum dialog cetak dibuka
    const ready = async () => {
      await new Promise((r) => setTimeout(r, 200))
      await document.fonts.ready
      await Promise.all([...document.querySelectorAll<HTMLImageElement>('#piagam-print img')].map((i) => i.decode().catch(() => {})))
      if (cancelled) return
      window.print()
      setPrinting(false)
    }
    void ready()
    return () => {
      cancelled = true
    }
  }, [printing])

  const preview = selected[0] ?? students[0]
  const page = (s: PiagamStudent) => (
    <PiagamPage key={s.id} student={s} data={doc} template={prefs.template} image={image} top={prefs.top} />
  )

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-3xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Piagam Penghargaan — Kelas {data.classroom.name}</DialogTitle>
            <DialogDescription>A4 mendatar. Latar unggahan dan pilihan di sini hanya tersimpan di browser ini.</DialogDescription>
          </DialogHeader>
          <style>{PIAGAM_CSS}</style>
          {preview ? (
            <div className="overflow-hidden rounded-xl border border-border">{page(preview)}</div>
          ) : (
            <p className="rounded-xl bg-muted p-4 text-sm">Belum ada nilai, sehingga peringkat belum bisa dihitung.</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {PIAGAM_TEMPLATES.map((t) => (
              <Button key={t.key} size="sm" variant="outline" onClick={() => setPrefs({ template: t.key, top: t.top })}
                className={cn('rounded-xl', prefs.template === t.key && 'border-violet-500 bg-violet-50 text-violet-800')}>
                {t.label}
              </Button>
            ))}
            {image && (
              <Button size="sm" variant="outline" onClick={() => setPrefs({ template: 'sendiri' })}
                className={cn('rounded-xl', prefs.template === 'sendiri' && 'border-violet-500 bg-violet-50 text-violet-800')}>
                Latar saya
              </Button>
            )}
            <Button size="sm" variant="outline" asChild className="rounded-xl">
              <label className="cursor-pointer">
                <ImagePlus className="h-4 w-4" /> Unggah latar
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f) }} />
              </label>
            </Button>
            {image && (
              <Button size="sm" variant="ghost" onClick={removeImage} aria-label="Hapus latar unggahan">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pg-place" className="text-xs">Tempat</Label>
              <Input id="pg-place" value={place} onChange={(e) => setPrefs({ place: e.target.value })} className="h-9 rounded-xl" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pg-top" className="text-xs">Posisi teks dari atas ({prefs.top} mm)</Label>
              <input id="pg-top" type="range" min={10} max={70} value={prefs.top} onChange={(e) => setPrefs({ top: Number(e.target.value) })} className="w-full accent-violet-600" />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="pg-motivation" className="text-xs">Kalimat motivasi</Label>
              <Input id="pg-motivation" value={prefs.motivation} maxLength={160} onChange={(e) => setPrefs({ motivation: e.target.value })} className="h-9 rounded-xl" />
            </div>
          </div>

          <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
            {students.map((s) => (
              <label key={s.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                <Checkbox checked={selected.some((x) => x.id === s.id)}
                  onCheckedChange={(v) => setPicked(v ? [...selected.map((x) => x.id), s.id] : selected.map((x) => x.id).filter((id) => id !== s.id))} />
                <span className="w-8 font-bold tabular-nums">#{s.rank}</span>
                <span className="flex-1">{s.name}</span>
                <span className="tabular-nums text-muted-foreground">{s.average.toFixed(2).replace('.', ',')}</span>
              </label>
            ))}
          </div>

          <Button onClick={() => setPrinting(true)} disabled={!selected.length || printing || !school}
            className="h-10 rounded-xl bg-violet-600 text-white hover:bg-violet-700">
            <Printer className="h-4 w-4" /> Cetak {selected.length} piagam
          </Button>
        </DialogContent>
      </Dialog>
      {printing && createPortal(
        <div id="piagam-print" className="fixed inset-0 z-[100] overflow-auto bg-white">
          <style>{PIAGAM_CSS + PIAGAM_PRINT_CSS}</style>
          {selected.map(page)}
        </div>,
        document.body
      )}
    </>
  )
}
