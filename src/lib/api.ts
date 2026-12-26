/** Tiny typed fetch wrapper for Lahseko APIs */
import { useAuthUI } from '@/lib/auth-store'
import { drain, enqueue, pendingJobs, track } from '@/lib/sync'
import { applyJob, sheetFromPath } from '@/lib/sync-overlay'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // lampirkan id user masuk — dipakai API manajemen akun untuk verifikasi peran
  const userId = useAuthUI.getState().user?.id
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(userId ? { 'x-user-id': userId } : {}),
      ...init?.headers,
    },
  })
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 && userId) useAuthUI.getState().logout()
  if (!res.ok) {
    throw new Error((body as { error?: string })?.error || 'Terjadi kesalahan, coba lagi')
  }
  return body as T
}

/** data turunan: tunggu antrean terunggah dulu agar angkanya sudah terbaru */
const NEEDS_UPLOAD = /^\/(report-cards|dashboard|attendance\/|grades\/|students|buku-induk|jadwal\/mapel)/

export async function apiGet<T>(path: string): Promise<T> {
  if (NEEDS_UPLOAD.test(path)) await drain()
  let data = await request<T>(path)
  const sheet = sheetFromPath(path)
  if (sheet) for (const job of pendingJobs()) data = applyJob(data, job, sheet)
  return data
}

async function mutate<T>(method: string, path: string, data?: unknown): Promise<T> {
  const send = () => request<T>(path, { method, ...(data === undefined ? {} : { body: JSON.stringify(data) }) })
  if (path.startsWith('/auth/')) return send()
  if (method === 'POST' && enqueue(path, data)) {
    const records = (data as { records?: unknown[] }).records
    return { success: true, saved: records?.length ?? 1 } as T
  }
  // perubahan lain menunggu antrean selesai agar urutannya benar (mis. sebelum lanjut semester)
  if (!(await drain())) throw new Error('Masih ada isian yang belum terunggah. Periksa koneksi lalu coba lagi.')
  return track(send)
}

export const apiPost = <T>(path: string, data: unknown) => mutate<T>('POST', path, data)
export const apiPatch = <T>(path: string, data: unknown) => mutate<T>('PATCH', path, data)
export const apiPut = <T>(path: string, data: unknown) => mutate<T>('PUT', path, data)
export const apiDelete = <T>(path: string) => mutate<T>('DELETE', path)

/** Unduh file dari API (xlsx/pdf) dengan header auth, lalu simpan otomatis. */
export async function apiDownload(path: string, filename: string): Promise<void> {
  await drain()
  const userId = useAuthUI.getState().user?.id
  const res = await fetch(`/api${path}`, {
    headers: userId ? { 'x-user-id': userId } : {},
  })
  if (res.status === 401 && userId) useAuthUI.getState().logout()
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body?.error || 'Gagal mengunduh file')
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Query string builder that skips empty values */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}
