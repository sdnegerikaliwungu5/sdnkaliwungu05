'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, User, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { PENDING_NOTE, useLibrarySource } from '@/components/library/source'
import { StudentSearch } from '@/components/library/borrower-picker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const PURPOSES = ['Membaca', 'Meminjam buku', 'Mengerjakan tugas', 'Belajar kelompok']

export function VisitDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Buku Kunjungan</DialogTitle>
        </DialogHeader>
        {open && <VisitForm onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function VisitForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient()
  const [kind, setKind] = useState<'individu' | 'rombongan'>('individu')
  const [who, setWho] = useState<'siswa' | 'umum'>('siswa')
  const [name, setName] = useState('')
  const [detail, setDetail] = useState('')
  const [count, setCount] = useState('')
  const [purpose, setPurpose] = useState(PURPOSES[0])
  const [busy, setBusy] = useState(false)
  const source = useLibrarySource()
  const classesQ = useQuery({
    queryKey: ['classes', source.key],
    queryFn: source.classes,
    enabled: kind === 'rombongan',
    networkMode: 'always',
  })

  function reset() {
    setName('')
    setDetail('')
    setCount('')
  }

  async function save() {
    setBusy(true)
    try {
      const sent = await source.addVisit({ kind, name, detail, count: Number(count), purpose })
      toast.success('Selamat datang di perpustakaan!', { description: sent ? name : name + PENDING_NOTE })
      for (const key of ['library-visits', 'library-stats']) queryClient.invalidateQueries({ queryKey: [key] })
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
      setBusy(false)
    }
  }

  const choice = (active: boolean) =>
    cn('rounded-2xl border-2 p-3 text-sm font-semibold', active ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-border text-slate-600')

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {(['individu', 'rombongan'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); reset() }} className={cn(choice(kind === k), 'flex flex-col items-center gap-1 py-5 text-base')}>
            {k === 'individu' ? <User className="h-8 w-8" /> : <UsersRound className="h-8 w-8" />}
            {k === 'individu' ? 'Perorangan' : 'Rombongan Kelas'}
          </button>
        ))}
      </div>

      {kind === 'individu' ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(['siswa', 'umum'] as const).map((w) => (
              <button key={w} type="button" aria-pressed={who === w} onClick={() => { setWho(w); reset() }} className={choice(who === w)}>
                {w === 'siswa' ? 'Siswa' : 'Umum'}
              </button>
            ))}
          </div>
          {who === 'umum' ? (
            <Input value={name} onChange={(e) => { setName(e.target.value); setDetail('Umum') }} maxLength={80} placeholder="Tulis nama kamu" aria-label="Nama pengunjung" className="h-14 rounded-2xl text-lg" />
          ) : name ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 p-4">
              <p className="min-w-0 truncate text-lg font-semibold">
                {name} <span className="text-sm font-normal text-muted-foreground">{detail}</span>
              </p>
              <Button size="sm" variant="outline" onClick={reset}>Ganti</Button>
            </div>
          ) : (
            <StudentSearch requireQuery onPick={(s) => { setName(s.name); setDetail(`Kelas ${s.classroom?.name ?? '-'}`) }} />
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {classesQ.data?.map((c) => (
              <button key={c.id} type="button" aria-pressed={name === `Kelas ${c.name}`} onClick={() => { setName(`Kelas ${c.name}`); setCount(String(c.studentCount || '')) }} className={cn(choice(name === `Kelas ${c.name}`), 'h-14 text-base')}>
                {c.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input type="number" min={1} max={500} value={count} onChange={(e) => setCount(e.target.value)} placeholder="Jumlah" aria-label="Jumlah anak" className="h-12 rounded-xl text-lg" />
            <Input value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={80} placeholder="Guru pendamping (boleh kosong)" aria-label="Guru pendamping" className="col-span-2 h-12 rounded-xl" />
          </div>
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        {PURPOSES.map((p) => (
          <button key={p} type="button" aria-pressed={purpose === p} onClick={() => setPurpose(p)} className={choice(purpose === p)}>
            {p}
          </button>
        ))}
      </div>

      <Button onClick={save} disabled={busy || !name.trim() || (kind === 'rombongan' && !(Number(count) > 0))} className="h-14 w-full gap-2 rounded-2xl bg-indigo-600 text-lg hover:bg-indigo-700">
        {busy && <Loader2 className="h-5 w-5 animate-spin" />}
        Simpan Kunjungan
      </Button>
    </div>
  )
}
