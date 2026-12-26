'use client'

/** Pasang service worker lalu simpan halaman beserta berkasnya, agar bisa dibuka tanpa internet */
import { JSQR_URL } from '@/components/library/qr-camera'

const SHELL = 'sdn-shell-v1' // sama dengan public/sw.js

export async function prepareOfflineShell(): Promise<boolean> {
  // di mode pengembangan berkas berubah terus, jadi tidak disimpan
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator) || !('caches' in window)) return false
  try {
    await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    void navigator.storage?.persist?.()
    await document.fonts.ready

    const cache = await caches.open(SHELL)
    const loaded = [
      ...performance.getEntriesByType('resource').map((e) => e.name),
      ...Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]'), (e) => e.src),
      ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"], link[rel="preload"]'), (e) => e.href),
    ].filter((u) => u.startsWith(`${location.origin}/_next/static/`))

    await cache.add('/')
    for (const url of new Set([...loaded, JSQR_URL])) {
      if (!(await cache.match(url))) await cache.add(url)
    }
    return true
  } catch {
    return false
  }
}
