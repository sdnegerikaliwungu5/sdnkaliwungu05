'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'

/** Browser tanpa BarcodeDetector (iPhone, Firefox, sebagian desktop) memakai jsQR dari CDN */
export const JSQR_URL = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'

type JsQr = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null
type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorClass = { new (o: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> }

function loadJsQr(): Promise<JsQr> {
  const w = window as unknown as { jsQR?: JsQr }
  if (w.jsQR) return Promise.resolve(w.jsQR)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = JSQR_URL
    script.onload = () => (w.jsQR ? resolve(w.jsQR) : reject(new Error('jsQR')))
    script.onerror = () => {
      script.remove()
      reject(new Error('jsQR'))
    }
    document.head.appendChild(script)
  })
}

/** Fungsi pembaca QR dari frame video */
async function createReader(): Promise<(video: HTMLVideoElement) => Promise<string | null>> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  if (Native && (await Native.getSupportedFormats()).includes('qr_code')) {
    const detector = new Native({ formats: ['qr_code'] })
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null
  }
  const jsQR = await loadJsQr()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  return async (video) => {
    const scale = Math.min(1, 800 / video.videoWidth)
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return jsQR(image.data, image.width, image.height)?.data ?? null
  }
}

/** Kamera yang berhenti sendiri saat komponen dilepas; memanggil onDetect sekali */
export function QrCamera({ onDetect }: { onDetect: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const callback = useRef(onDetect)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    callback.current = onDetect
  }, [onDetect])

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Kamera hanya bisa dipakai lewat alamat https. Ketik kode buku di bawah.')
          return
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        const video = videoRef.current
        if (stopped || !video) return stream.getTracks().forEach((t) => t.stop())
        video.srcObject = stream
        await video.play()
        const read = await createReader()
        if (stopped) return
        setReady(true)
        const tick = async () => {
          if (stopped) return
          const text = video.videoWidth ? await read(video).catch(() => null) : null
          if (stopped) return
          if (text) {
            navigator.vibrate?.(80)
            callback.current(text)
          } else timer = setTimeout(tick, 200)
        }
        void tick()
      } catch (e) {
        if (stopped) return
        const name = e instanceof Error ? e.name : ''
        setError(
          name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau ketik kode buku.'
            : name === 'NotFoundError'
              ? 'Tidak ada kamera di perangkat ini. Ketik kode buku atau pakai alat scanner.'
              : 'Kamera atau pembaca QR gagal dimuat. Periksa koneksi, atau ketik kode buku.'
        )
      }
    }
    void start()

    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  if (error) return <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">{error}</p>

  return (
    <div className="relative aspect-square max-h-72 w-full overflow-hidden rounded-xl bg-slate-900">
      <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
      {ready ? (
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-1/2 w-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-4 border-white/80" />
      ) : (
        <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white">
          <Loader2 className="h-4 w-4 animate-spin" /> Menyalakan kamera…
        </p>
      )}
    </div>
  )
}
