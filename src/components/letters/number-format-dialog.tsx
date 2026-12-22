'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Hash } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPut } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { toISODate } from '@/lib/format'
import { formatLetterNumber, LETTER_TOKENS } from '@/lib/letter-number'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Settings {
  format: string
  digits: number
  start: number
  next: string
}

export function NumberFormatButton() {
  const queryClient = useQueryClient()
  const canEdit = useAuthUI((s) => s.user?.role) !== 'guru'
  const [form, setForm] = useState<{ format: string; digits: string; start: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const q = useQuery({ queryKey: ['letter-format'], queryFn: () => apiGet<Settings>('/letters/format') })

  if (!canEdit) return null

  const valid = !!form && form.format.split('{NOMOR}').length === 2
  const preview = form
    ? formatLetterNumber(form.format, Number(form.start) || 1, toISODate(), Number(form.digits) || 1)
    : ''

  async function save() {
    if (!form) return
    setSaving(true)
    try {
      await apiPut('/letters/format', { format: form.format, digits: Number(form.digits), start: Number(form.start) })
      await queryClient.invalidateQueries({ queryKey: ['letter-format'] })
      toast.success('Format nomor surat tersimpan')
      setForm(null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={!q.data}
        className="h-9 gap-1.5 rounded-xl"
        onClick={() => q.data && setForm({ format: q.data.format, digits: String(q.data.digits), start: String(q.data.start) })}
      >
        <Hash className="h-4 w-4" /> Format Nomor
      </Button>
      <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Format Nomor Surat</DialogTitle>
            <DialogDescription>
              Ketik bagian tetap apa adanya, lalu sisipkan bagian otomatis di posisi mana pun. {'{NOMOR}'} wajib satu kali.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-3">
              <Input aria-label="Format nomor" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })} className="h-10 rounded-xl font-mono text-sm" />
              <div className="flex flex-wrap gap-1.5">
                {LETTER_TOKENS.map((t) => (
                  <button key={t} type="button" onClick={() => setForm({ ...form, format: form.format + t })} className="rounded-lg bg-rose-50 px-2 py-1 font-mono text-xs text-rose-700 hover:bg-rose-100">
                    + {t}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                <label>
                  Jumlah digit nomor
                  <Input type="number" min={1} max={6} value={form.digits} onChange={(e) => setForm({ ...form, digits: e.target.value })} className="mt-1 h-10 rounded-xl" />
                </label>
                <label>
                  Mulai dari nomor (tahun ini)
                  <Input type="number" min={1} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className="mt-1 h-10 rounded-xl" />
                </label>
              </div>
              <p className="rounded-xl bg-muted/60 p-3 text-sm">
                Contoh: <span className="font-mono font-semibold">{valid ? preview : 'format harus memuat satu {NOMOR}'}</span>
              </p>
              <p className="text-xs text-muted-foreground">Nomor urut kembali ke 1 setiap tahun. Surat lama tidak berubah.</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setForm(null)} className="h-9 rounded-xl">Batal</Button>
                <Button onClick={save} disabled={!valid || saving} className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700">Simpan</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
