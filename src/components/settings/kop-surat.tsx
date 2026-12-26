'use client'

import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Mail, Save, Loader2, Upload, Trash2, ImageIcon } from 'lucide-react'
import { toast } from 'sonner'
import Image from 'next/image'
import { apiPatch } from '@/lib/api'
import { fileToDataUrl } from '@/lib/photo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

export interface SchoolSettings {
  id: string
  name: string
  npsn: string | null
  address: string | null
  district: string | null
  city: string | null
  province: string | null
  phone: string | null
  email: string | null
  description: string | null
  contacts: string | null
  vision: string | null
  mission: string | null
  principal: string | null
  principalNip: string | null
  academicYear: string
  semester: string
  ppdbOpen: boolean
  ppdbAnnounce: string | null
  ppdbYear: string | null
  kopLine1: string | null
  kopLine2: string | null
  kopLine3: string | null
  kopAddress: string | null
  kopContact: string | null
  kopLogo: string | null
}

type KopForm = {
  kopLine1: string
  kopLine2: string
  kopLine3: string
  kopAddress: string
  kopContact: string
  kopLogo: string | null
}

function toForm(s: SchoolSettings): KopForm {
  return {
    kopLine1: s.kopLine1 ?? '',
    kopLine2: s.kopLine2 ?? '',
    kopLine3: s.kopLine3 ?? s.name,
    kopAddress: s.kopAddress ?? '',
    kopContact: s.kopContact ?? '',
    kopLogo: s.kopLogo,
  }
}

/**
 * Section Pengaturan — Kop Surat: teks & logo yang bisa disesuaikan,
 * dipakai modul Surat Sekolah.
 */
export function KopSuratSection({ school }: { school: SchoolSettings }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<KopForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [logoBusy, setLogoBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setForm((f) => f ?? toForm(school))
  }, [school])

  if (!form) return null

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(school))

  async function handlePickLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setLogoBusy(true)
    try {
      // logo dikecilkan & dibiarkan PNG agar transparansi tetap aman
      const dataUrl = await fileToDataUrl(file, { maxSize: 256, mime: 'image/png' })
      setForm((f) => (f ? { ...f, kopLogo: dataUrl } : f))
      toast.success('Logo siap dipakai', { description: 'Jangan lupa klik Simpan Kop Surat.' })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses logo')
    } finally {
      setLogoBusy(false)
    }
  }

  async function handleSave() {
    if (!form) return
    if (!form.kopLine3.trim()) {
      toast.error('Baris nama sekolah (baris 3) wajib diisi')
      return
    }
    setSaving(true)
    try {
      const updated = await apiPatch<SchoolSettings>('/settings', {
        kopLine1: form.kopLine1,
        kopLine2: form.kopLine2,
        kopLine3: form.kopLine3,
        kopAddress: form.kopAddress,
        kopContact: form.kopContact,
        kopLogo: form.kopLogo ?? '',
      })
      setForm(toForm(updated))
      toast.success('Kop surat tersimpan', {
        description: 'Pratinjau surat resmi kini memakai kop ini.',
      })
      queryClient.invalidateQueries({ queryKey: ['school'] })
      queryClient.invalidateQueries({ queryKey: ['letters'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan kop surat')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden rounded-2xl border border-rose-200/70 bg-card shadow-sm"
    >
      <div className="flex items-center gap-2.5 border-b border-border/70 bg-muted/40 px-5 py-3.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700 shadow-sm">
          <Mail className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-800">Kop Surat Sekolah</h2>
          <p className="text-xs text-muted-foreground">Teks dan logo kop untuk surat resmi — sesuaikan milik sekolah Anda</p>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Form */}
          <div className="grid grid-cols-1 gap-3.5">
            <Field label="Baris 1 (instansi)">
              <Input
                value={form.kopLine1}
                onChange={(e) => setForm((f) => (f ? { ...f, kopLine1: e.target.value.toUpperCase() } : f))}
                placeholder="PEMERINTAH KOTA BANDUNG"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Baris 2 (dinas)">
              <Input
                value={form.kopLine2}
                onChange={(e) => setForm((f) => (f ? { ...f, kopLine2: e.target.value.toUpperCase() } : f))}
                placeholder="DINAS PENDIDIKAN"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Baris 3 (nama sekolah) *">
              <Input
                value={form.kopLine3}
                onChange={(e) => setForm((f) => (f ? { ...f, kopLine3: e.target.value.toUpperCase() } : f))}
                placeholder={school.name.toUpperCase()}
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Alamat">
              <Textarea
                value={form.kopAddress}
                onChange={(e) => setForm((f) => (f ? { ...f, kopAddress: e.target.value } : f))}
                placeholder="Jl. … , Kec. … , Kota …"
                className="min-h-[64px] rounded-xl"
              />
            </Field>
            <Field label="Kontak (telp · surel · web)">
              <Input
                value={form.kopContact}
                onChange={(e) => setForm((f) => (f ? { ...f, kopContact: e.target.value } : f))}
                placeholder="Telp. … · surel: …"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Logo Kop">
              <div className="flex items-center gap-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePickLogo}
                  aria-label="Pilih file logo"
                />
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-background">
                  {form.kopLogo ? (
                     
                    <img src={form.kopLogo} alt="Logo kop" className="h-full w-full object-contain" />
                  ) : (
                    <Image src="/logo.svg" alt="Logo Lahseko" width={48} height={19} className="h-7 w-auto" />
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileRef.current?.click()}
                    disabled={logoBusy}
                    className="h-8 gap-1.5 rounded-lg"
                  >
                    {logoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    {form.kopLogo ? 'Ganti Logo' : 'Unggah Logo'}
                  </Button>
                  {form.kopLogo && (
                    <button
                      type="button"
                      onClick={() => setForm((f) => (f ? { ...f, kopLogo: null } : f))}
                      className="flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" /> Hapus (pakai logo Lahseko)
                    </button>
                  )}
                </div>
              </div>
            </Field>
          </div>

          {/* Pratinjau */}
          <div className="lg:sticky lg:top-20 lg:self-start">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <ImageIcon className="h-3.5 w-3.5" /> Pratinjau Kop
            </p>
            <div className="rounded-2xl border border-border/80 bg-white p-5 shadow-inner">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center">
                  {form.kopLogo ? (
                     
                    <img src={form.kopLogo} alt="Logo kop" className="max-h-14 max-w-14 object-contain" />
                  ) : (
                    <Image src="/logo.svg" alt="Logo Lahseko" width={56} height={23} className="h-14 w-auto max-w-14 object-contain" />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-center">
                  {form.kopLine1 && (
                    <p className="text-[13px] font-bold uppercase tracking-wide text-slate-900">{form.kopLine1}</p>
                  )}
                  {form.kopLine2 && (
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-800">{form.kopLine2}</p>
                  )}
                  <p className="text-[15px] font-bold uppercase tracking-wide text-slate-900">{form.kopLine3}</p>
                  {form.kopAddress && (
                    <p className="mt-0.5 text-[10px] leading-snug text-slate-600">{form.kopAddress}</p>
                  )}
                  {form.kopContact && <p className="text-[10px] text-slate-600">{form.kopContact}</p>}
                </div>
                <div className="w-14 shrink-0" aria-hidden />
              </div>
              <div className="mt-2.5 border-b-[2.5px] border-slate-900" />
              <div className="mt-[2px] border-b border-slate-900" />
              <p className="mt-3 text-center text-[10px] italic text-slate-300">
                … isi surat mulai di sini
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          {dirty && <span className="text-xs text-muted-foreground">Ada perubahan belum disimpan</span>}
          <Button
            onClick={handleSave}
            disabled={!dirty || saving}
            className="h-10 gap-1.5 rounded-xl bg-slate-600 text-white shadow-lg shadow-slate-600/20 hover:bg-slate-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Simpan Kop Surat
          </Button>
        </div>
      </div>
    </motion.section>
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
