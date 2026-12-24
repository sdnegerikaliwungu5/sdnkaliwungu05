'use client'

/**
 * Simpan di latar belakang.
 * Isian harian (nilai, absensi, catatan wali) dicatat dulu di localStorage lalu diunggah
 * berurutan; hanya operasi yang aman dikirim ulang yang boleh masuk antrean.
 * Perubahan lain tetap dikirim langsung, tetapi ikut dihitung oleh indikator.
 */
import { create } from 'zustand'
import { useAuthUI } from '@/lib/auth-store'

const KEY = 'sdn-antrean-simpan'
const QUEUEABLE = ['/grades', '/attendance', '/report-cards/note']

export interface SyncJob {
  id: string
  userId: string
  path: string
  body: Record<string, unknown>
}

export const useSync = create<{
  queued: number // isian di antrean
  active: number // perubahan yang sedang dikirim langsung
  stuck: boolean // koneksi/server bermasalah, menunggu dicoba lagi
  errors: string[] // ditolak server
}>(() => ({ queued: 0, active: 0, stuck: false, errors: [] }))

const userId = () => (useAuthUI.getState().user?.id as string | undefined) ?? ''

function read(): SyncJob[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** antrean milik akun yang sedang masuk */
export const pendingJobs = () => (typeof window === 'undefined' ? [] : read().filter((j) => j.userId === userId()))

export const refreshCount = () => useSync.setState({ queued: pendingJobs().length })

function write(jobs: SyncJob[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(jobs))
    refreshCount()
    return true
  } catch {
    return false
  }
}

const remove = (id: string) => write(read().filter((j) => j.id !== id))

/* ---- pendengar: memperbarui tampilan ---- */
type Listener = { queued: (job: SyncJob) => void; uploaded: () => void }
let listener: Listener | null = null
export const onSync = (l: Listener) => {
  listener = l
  return () => {
    listener = null
  }
}

/** Masukkan ke antrean; false = harus dikirim langsung */
export function enqueue(path: string, body: unknown) {
  if (typeof window === 'undefined' || !userId() || !QUEUEABLE.includes(path)) return false
  const job: SyncJob = { id: crypto.randomUUID(), userId: userId(), path, body: body as SyncJob['body'] }
  if (!write([...read(), job])) return false
  listener?.queued(job)
  void drain()
  return true
}

/* ---- pengunggahan ---- */
let running: Promise<boolean> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let delay = 2000

async function upload(): Promise<boolean> {
  let sent = false
  let done = true
  for (let job = pendingJobs()[0]; job; job = pendingJobs()[0]) {
    let res: Response | null = null
    try {
      res = await fetch(`/api${job.path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': job.userId },
        body: JSON.stringify(job.body),
      })
    } catch {
      // tidak ada koneksi
    }
    if (res?.status === 401) {
      useAuthUI.getState().logout() // antrean disimpan, dikirim setelah masuk lagi
      done = false
      break
    }
    if (!res || res.status >= 500 || res.status === 408 || res.status === 429) {
      useSync.setState({ stuck: true })
      clearTimeout(timer)
      timer = setTimeout(() => void drain(), delay)
      delay = Math.min(delay * 2, 30_000)
      done = false
      break
    }
    if (!res.ok) {
      const { error } = (await res.json().catch(() => ({}))) as { error?: string }
      useSync.setState((s) => ({ errors: [...s.errors, error || 'Perubahan ditolak server'] }))
    }
    remove(job.id)
    sent = true
    delay = 2000
    useSync.setState({ stuck: false })
  }
  if (sent) listener?.uploaded()
  return done
}

/** Unggah antrean; true bila antrean habis. Aman dipanggil berkali-kali. */
export function drain(): Promise<boolean> {
  if (running) return running
  if (!pendingJobs().length) return Promise.resolve(true)
  // kunci antar-tab agar urutan kiriman terjaga
  const task = (async () => (navigator.locks ? await navigator.locks.request(KEY, upload) : await upload()))()
  running = task.finally(() => {
    running = null
  })
  return running.then((ok) => (ok && pendingJobs().length ? drain() : ok))
}

export function discardPending() {
  clearTimeout(timer)
  write(read().filter((j) => j.userId !== userId()))
  useSync.setState({ stuck: false })
  listener?.uploaded()
}

/** Hitung perubahan yang dikirim langsung */
export async function track<T>(task: () => Promise<T>): Promise<T> {
  useSync.setState((s) => ({ active: s.active + 1 }))
  try {
    return await task()
  } finally {
    useSync.setState((s) => ({ active: s.active - 1 }))
  }
}
