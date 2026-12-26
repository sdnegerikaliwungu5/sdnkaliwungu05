/* Agar aplikasi (terutama mode pengunjung perpustakaan) tetap bisa dibuka tanpa internet. */
const SHELL = 'sdn-shell-v1'
const COVERS = 'sdn-covers'
const JSQR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

async function cacheFirst(name, request) {
  const cache = await caches.open(name)
  const hit = await cache.match(request.url)
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok) await cache.put(request.url, res.clone())
  return res
}

async function networkFirst(request, key) {
  const cache = await caches.open(SHELL)
  try {
    const res = await fetch(request)
    if (res.ok) await cache.put(key, res.clone())
    return res
  } catch (e) {
    const hit = await cache.match(key)
    if (hit) return hit
    throw e
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  if (request.url === JSQR) return event.respondWith(cacheFirst(SHELL, request))

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // data API tidak pernah disimpan di sini, kecuali gambar sampul (alamatnya berversi)
  if (url.pathname.startsWith('/api/')) {
    if (/^\/api\/library\/books\/\d+\/cover$/.test(url.pathname)) event.respondWith(cacheFirst(COVERS, request))
    return
  }
  if (request.mode === 'navigate') {
    if (url.pathname === '/') event.respondWith(networkFirst(request, '/'))
    return
  }
  if (url.pathname.startsWith('/_next/static/')) return event.respondWith(cacheFirst(SHELL, request))
  if (/\.(png|svg|jpg|ico)$/.test(url.pathname)) event.respondWith(networkFirst(request, request.url))
})
