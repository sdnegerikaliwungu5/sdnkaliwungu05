/** Tiny typed fetch wrapper for Lahseko APIs */
import { useAuthUI } from '@/lib/auth-store'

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

export const apiGet = <T>(path: string) => request<T>(path)
export const apiPost = <T>(path: string, data: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(data) })
export const apiPatch = <T>(path: string, data: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(data) })
export const apiPut = <T>(path: string, data: unknown) =>
  request<T>(path, { method: 'PUT', body: JSON.stringify(data) })
export const apiDelete = <T>(path: string) => request<T>(path, { method: 'DELETE' })

/** Unduh file dari API (xlsx/pdf) dengan header auth, lalu simpan otomatis. */
export async function apiDownload(path: string, filename: string): Promise<void> {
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
