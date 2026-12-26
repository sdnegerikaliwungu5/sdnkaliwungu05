'use client'

import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { fileToDataUrl } from '@/lib/photo'
import { Button } from '@/components/ui/button'

/** kecilkan ke 360×480 JPEG (umumnya 20–40 KB) */
async function compressCover(file: File) {
  let image = ''
  for (const quality of [0.72, 0.55, 0.4]) {
    image = await fileToDataUrl(file, { maxSize: 480, quality, cropAspect: 3 / 4 })
    if (image.length < 120_000) break
  }
  return image
}

/** Isian sampul di form buku. value: data URL baru, null = dihapus, undefined = tidak diubah */
export function CoverField({
  current,
  value,
  onChange,
}: {
  current: string | null
  value: string | null | undefined
  onChange: (v: string | null) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const preview = value === undefined ? current : value

  async function pick(file?: File) {
    if (!file) return
    setBusy(true)
    try {
      onChange(await compressCover(file))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gambar tidak dapat diproses')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-4">
      <span className="flex aspect-[3/4] w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-slate-400">
        {preview ? <img src={preview} alt="Sampul buku" className="h-full w-full object-cover" /> : <ImagePlus className="h-7 w-7" />}
      </span>
      <div className="space-y-2">
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()} className="h-9 rounded-xl">
            {busy ? 'Memproses…' : preview ? 'Ganti sampul' : 'Pilih gambar'}
          </Button>
          {preview && (
            <Button type="button" variant="ghost" onClick={() => onChange(null)} className="h-9 gap-1 rounded-xl text-rose-600">
              <Trash2 className="h-4 w-4" /> Hapus sampul
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Otomatis dipotong 3:4 dan diperkecil agar hemat ruang.</p>
      </div>
    </div>
  )
}
