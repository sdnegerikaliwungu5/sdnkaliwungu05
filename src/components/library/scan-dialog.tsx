'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpenCheck, BookUser, Camera, CheckCircle2, Loader2, ScanLine } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPatch, apiPost, qs } from '@/lib/api'
import { useDebounced } from '@/hooks/use-debounced'
import { formatDateID } from '@/lib/format'
import { copyLabel } from '@/lib/library/qr'
import { QrCamera } from '@/components/library/qr-camera'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface LoanInfo {
  id: number
  studentName: string
  studentNis: string
  className: string
  borrowDate: string
  dueDate: string
  overdue: boolean
}

interface ScanResult {
  book: { id: number; code: string; title: string; author: string }
  copyNo: number
  available: number
  loan: LoanInfo | null
  manualLoans: LoanInfo[]
}

interface Student {
  id: number
  name: string
  nis: string
  classroom?: { name: string } | null
}

export function ScanDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <ScanLine className="h-5 w-5 text-indigo-600" /> Scan QR Buku
          </DialogTitle>
        </DialogHeader>
        {/* isi dilepas saat ditutup: kamera mati dan pilihan direset */}
        {open && <ScanFlow />}
      </DialogContent>
    </Dialog>
  )
}

function ScanFlow() {
  const queryClient = useQueryClient()
  const [result, setResult] = useState<ScanResult | null>(null)
  const [typed, setTyped] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [camera, setCamera] = useState(true)
  // peminjam tetap terpilih agar satu siswa bisa meminjam beberapa buku berurutan
  const [student, setStudent] = useState<Student | null>(null)
  const [search, setSearch] = useState('')
  const [days, setDays] = useState('14')
  const debounced = useDebounced(search)

  const studentsQ = useQuery({
    queryKey: ['students-all', debounced],
    queryFn: () => apiGet<{ data: Student[] }>(`/students${qs({ all: 1, q: debounced })}`),
    enabled: !!result && !result.loan && !student,
  })

  async function lookup(code: string) {
    if (!code.trim()) return
    setCamera(false)
    setDone('')
    setLoading(true)
    try {
      setResult(await apiGet<ScanResult>(`/library/scan${qs({ code: code.trim() })}`))
      setTyped('')
    } catch (e) {
      setResult(null)
      toast.error(e instanceof Error ? e.message : 'Gagal membaca kode')
    } finally {
      setLoading(false)
    }
  }

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true)
    try {
      await action()
      setResult(null)
      setDone(message)
      for (const key of ['library-books', 'library-loans', 'dashboard']) queryClient.invalidateQueries({ queryKey: [key] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const giveBack = (loan: LoanInfo, title: string) =>
    run(() => apiPatch(`/library/loans/${loan.id}`, {}), `${title} dikembalikan oleh ${loan.studentName}`)

  const borrow = (r: ScanResult, s: Student) =>
    run(
      () => apiPost('/library/loans', { bookId: r.book.id, studentId: s.id, days: Number(days), copyNo: r.copyNo }),
      `${r.book.title} dipinjam oleh ${s.name}`
    )

  function scanAgain() {
    setResult(null)
    setDone('')
    setCamera(true)
  }

  return (
    <div className="space-y-4">
      {done && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" /> {done}
        </p>
      )}

      {camera ? (
        <QrCamera onDetect={lookup} />
      ) : (
        <Button onClick={scanAgain} disabled={loading || busy} className="h-11 w-full gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700">
          <Camera className="h-4 w-4" /> Scan buku berikutnya
        </Button>
      )}

      {/* alat scanner USB mengetik kode lalu menekan Enter, jadi cukup lewat kotak ini */}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void lookup(typed)
        }}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Atau ketik kode, cth. BK-001/2" className="h-10 rounded-xl" />
        <Button type="submit" variant="outline" disabled={!typed.trim() || loading} className="h-10 rounded-xl">
          Cari
        </Button>
      </form>

      {loading && (
        <p className="flex justify-center py-4 text-indigo-600">
          <Loader2 className="h-5 w-5 animate-spin" />
        </p>
      )}

      {result && !loading && (
        <div className="space-y-3">
          <div className="rounded-xl bg-indigo-50/70 p-3">
            <p className="font-semibold text-slate-800">{result.book.title}</p>
            <p className="text-xs text-muted-foreground">
              {result.book.author} · <span className="font-mono">{copyLabel(result.book.code, result.copyNo)}</span>
            </p>
          </div>

          {result.loan ? (
            <div className="space-y-3">
              <LoanRow loan={result.loan} />
              <Button
                onClick={() => giveBack(result.loan!, result.book.title)}
                disabled={busy}
                className="h-11 w-full gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpenCheck className="h-4 w-4" />}
                Kembalikan Buku
              </Button>
            </div>
          ) : (
            <>
              {result.manualLoans.length > 0 && (
                <div className="space-y-2 rounded-xl border border-border/70 p-3">
                  <p className="text-xs text-muted-foreground">
                    Dipinjam tanpa nomor eksemplar. Bila buku ini sedang dikembalikan, pilih nama peminjamnya:
                  </p>
                  {result.manualLoans.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-2">
                      <LoanRow loan={l} />
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => giveBack(l, result.book.title)}>
                        Kembalikan
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {result.available === 0 ? (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Semua eksemplar tercatat sedang dipinjam.</p>
              ) : (
                <>
                  {student ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{student.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {student.nis} · Kelas {student.classroom?.name ?? '-'}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setStudent(null)}>
                        Ganti
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau NIS peminjam…" className="h-10 rounded-xl" />
                      <div className="max-h-48 overflow-y-auto rounded-xl border border-border/70 p-1">
                        {studentsQ.isLoading ? (
                          <p className="py-4 text-center text-sm text-muted-foreground">Memuat daftar siswa…</p>
                        ) : !studentsQ.data?.data.length ? (
                          <p className="py-4 text-center text-sm text-muted-foreground">Siswa tidak ditemukan.</p>
                        ) : (
                          studentsQ.data.data.map((s) => (
                            <button key={s.id} type="button" onClick={() => setStudent(s)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                              <span className="block truncate text-sm font-medium text-slate-800">{s.name}</span>
                              <span className="block text-xs text-muted-foreground">
                                {s.nis} · Kelas {s.classroom?.name ?? '-'}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                  <Select value={days} onValueChange={setDays}>
                    <SelectTrigger className="h-10 w-full rounded-xl" aria-label="Lama pinjam"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['7', '14', '30'].map((d) => (
                        <SelectItem key={d} value={d}>Lama pinjam {d} hari</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => student && borrow(result, student)}
                    disabled={!student || busy}
                    className={cn('h-11 w-full gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700')}
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookUser className="h-4 w-4" />}
                    Pinjamkan Buku
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

function LoanRow({ loan }: { loan: LoanInfo }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="truncate font-semibold text-slate-800">
        {loan.studentName} <span className="font-normal text-muted-foreground">· Kelas {loan.className}</span>
      </p>
      <p className={cn('text-xs', loan.overdue ? 'font-semibold text-rose-600' : 'text-muted-foreground')}>
        Dipinjam {formatDateID(loan.borrowDate)} · jatuh tempo {formatDateID(loan.dueDate)}
        {loan.overdue ? ' (terlambat)' : ''}
      </p>
    </div>
  )
}
