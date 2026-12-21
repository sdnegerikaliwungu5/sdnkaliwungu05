'use client'

/**
 * Utilitas gambar sisi klien: File → data URL terkompresi (canvas).
 * Dipakai untuk pas foto siswa & logo kop surat.
 */

export interface PhotoOptions {
  /** sisi terpanjang maksimum (px) */
  maxSize?: number
  /** kualitas JPEG 0–1 (foto) */
  quality?: number
  /** format keluaran — PNG menjaga transparansi (logo) */
  mime?: 'image/jpeg' | 'image/png'
  /** crop tengah ke rasio tertentu, cth. 3/4 untuk pas foto 3×4 */
  cropAspect?: number
}

export async function fileToDataUrl(
  file: File,
  { maxSize = 480, quality = 0.85, mime = 'image/jpeg', cropAspect }: PhotoOptions = {}
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG/PNG)')
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran gambar maksimal 15MB')
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Gagal membaca file'))
    reader.readAsDataURL(file)
  })

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('Gambar tidak dapat dibaca'))
    el.src = dataUrl
  })

  // hitung area crop (rasio) lalu skala ke maxSize
  let sx = 0
  let sy = 0
  let sw = img.naturalWidth
  let sh = img.naturalHeight
  if (cropAspect && cropAspect > 0) {
    const current = sw / sh
    if (current > cropAspect) {
      // terlalu lebar → potong kiri-kanan (tengah)
      sw = Math.round(sh * cropAspect)
      sx = Math.round((img.naturalWidth - sw) / 2)
    } else {
      // terlalu tinggi → potong atas-bawah (tengah)
      sh = Math.round(sw / cropAspect)
      sy = Math.round((img.naturalHeight - sh) / 2)
    }
  }

  const scale = Math.min(1, maxSize / Math.max(sw, sh))
  const dw = Math.max(1, Math.round(sw * scale))
  const dh = Math.max(1, Math.round(sh * scale))

  const canvas = document.createElement('canvas')
  canvas.width = dw
  canvas.height = dh
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh)

  return canvas.toDataURL(mime, mime === 'image/jpeg' ? quality : undefined)
}
