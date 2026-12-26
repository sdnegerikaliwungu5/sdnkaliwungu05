'use client'

/**
 * Penyimpanan mode pengunjung di browser (IndexedDB) dan sinkronisasinya.
 * Setiap peminjaman/pengembalian/kunjungan dicatat dulu di perangkat, lalu dikirim
 * berurutan. Memakai fetch langsung: sesi yang habis tidak boleh membuang antrean.
 */
import { create } from 'zustand'
import { nowTime, today } from './date'
import type { Op, OpType, Snapshot } from './offline-logic'
import { coverUrl } from './cover-url'

export const COVER_CACHE = 'sdn-covers'

export const useOffline = create<{
  ready: boolean // data di perangkat sudah dibaca
  snapshot: Snapshot | null
  ops: Op[]
  online: boolean // permintaan terakhir ke server berhasil
  problem: string // alasan antrean tertahan
}>(() => ({ ready: false, snapshot: null, ops: [], online: true, problem: '' }))

/* ---- IndexedDB ---- */

let dbPromise: Promise<IDBDatabase> | null = null

function open() {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('sdn-perpustakaan', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('data')
      req.result.createObjectStore('ops', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error)
    }
  })
  return dbPromise
}

async function transact(run: (data: IDBObjectStore, ops: IDBObjectStore) => void) {
  const db = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['data', 'ops'], 'readwrite')
    run(tx.objectStore('data'), tx.objectStore('ops'))
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

/** baca ulang dari perangkat; tab lain bisa mengubahnya */
export async function loadOffline() {
  let snapshot: Snapshot | undefined
  let ops: Op[] = []
  try {
    await transact((data, store) => {
      const s = data.get('snapshot')
      const o = store.getAll()
      s.onsuccess = () => (snapshot = s.result)
      o.onsuccess = () => (ops = o.result)
    })
  } catch {
    useOffline.setState({ ready: true, problem: 'Browser ini tidak bisa menyimpan data untuk dipakai offline.' })
    return
  }
  ops.sort((a, b) => a.at.localeCompare(b.at))
  useOffline.setState({ ready: true, snapshot: snapshot ?? null, ops })
}

const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

/* ---- sinkronisasi ---- */

class Rejected extends Error {}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(20_000) })
  if (res.status === 401) throw new Rejected('Sesi login berakhir. Keluar mode pengunjung lalu masuk lagi agar catatan terkirim.')
  if (!res.ok) throw new Rejected('Server sedang bermasalah, akan dicoba lagi.')
  return res.json() as Promise<T>
}

async function send() {
  const results = new Map<string, string | undefined>()
  const pending = useOffline.getState().ops.filter((o) => !o.error)
  for (let i = 0; i < pending.length; i += 50) {
    const body = JSON.stringify({ ops: pending.slice(i, i + 50) })
    const res = await call<{ results: { id: string; error?: string }[] }>('/api/library/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    for (const r of res.results) results.set(r.id, r.error)
  }
  return results
}

let running: Promise<void> | null = null
let again = false
let wantRefresh = false

/** kirim antrean, lalu (bila diminta) perbarui data di perangkat */
export function syncNow(refresh = true): Promise<void> {
  wantRefresh ||= refresh
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      const fresh = wantRefresh
      wantRefresh = false
      try {
        await loadOffline()
        const results = await send()
        const snapshot = fresh || results.size ? await call<Snapshot>('/api/library/offline') : null
        const sent = useOffline.getState().ops.filter((o) => results.has(o.id))
        // data baru dan penghapusan antrean disimpan sekaligus agar angkanya tidak pernah dobel
        await transact((data, store) => {
          if (snapshot) data.put(snapshot, 'snapshot')
          for (const op of sent) {
            const error = results.get(op.id)
            if (error) store.put({ ...op, error })
            else store.delete(op.id)
          }
        })
        await loadOffline()
        useOffline.setState({ online: true, problem: '' })
        if (snapshot) void cacheCovers(snapshot)
      } catch (e) {
        again = false
        useOffline.setState(e instanceof Rejected ? { online: true, problem: e.message } : { online: false, problem: '' })
      }
    } while (again)
    running = null
  })()
  return running
}

/** simpan sampul yang belum ada di perangkat dan buang yang sudah tidak dipakai */
async function cacheCovers(snapshot: Snapshot) {
  if (!('caches' in window)) return
  try {
    const cache = await caches.open(COVER_CACHE)
    const wanted = new Set(snapshot.books.filter((b) => b.coverVersion).map((b) => new URL(coverUrl(b.id, b.coverVersion), location.origin).href))
    const have = new Set((await cache.keys()).map((r) => r.url))
    for (const url of have) if (!wanted.has(url)) await cache.delete(url)
    for (const url of wanted) if (!have.has(url)) await cache.add(url)
  } catch {
    // koneksi putus di tengah jalan: dilanjutkan pada sinkronisasi berikutnya
  }
}

/**
 * Catat di perangkat lalu coba kirim. Melempar galat bila server menolaknya,
 * mengembalikan false bila masih menunggu koneksi.
 */
export async function record(type: OpType, data: Record<string, unknown>, label: string) {
  const op: Op = { id: newId(), type, at: new Date().toISOString(), date: today(), time: nowTime(), data, label }
  await transact((_, store) => store.put(op))
  await loadOffline()
  // jaringan lambat tidak boleh menahan pengunjung: kiriman berlanjut di belakang
  await Promise.race([syncNow(false), new Promise((r) => setTimeout(r, 5000))])
  const left = useOffline.getState().ops.find((o) => o.id === op.id)
  if (left?.error) {
    await discardOp(op.id)
    throw new Error(left.error)
  }
  return !left
}

export async function discardOp(id: string) {
  await transact((_, store) => store.delete(id))
  await loadOffline()
}

/** saat keluar mode pengunjung: nama siswa tidak perlu tertinggal di perangkat */
export async function clearSnapshot() {
  await loadOffline()
  if (useOffline.getState().ops.length) return
  await transact((data) => data.delete('snapshot')).catch(() => {})
  useOffline.setState({ snapshot: null })
}
