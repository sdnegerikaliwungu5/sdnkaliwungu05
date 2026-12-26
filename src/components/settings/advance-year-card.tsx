'use client'

import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  CalendarClock,
  School,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Info,
  TrendingUp,
  Repeat2,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface AdvanceStudent {
  id: number
  name: string
  className: string
  classLevel: number
}

interface PreviewResponse {
  current: string
  next: string
  graduateYear: number
  semester: string
  naik: AdvanceStudent[]
  lulus: AdvanceStudent[]
  tinggal: AdvanceStudent[]
  tidakLulus: AdvanceStudent[]
  belum: AdvanceStudent[]
  tanpaKelas: number
}

interface AdvanceResult extends PreviewResponse {
  success: boolean
  mode: 'semester' | 'tahun'
  sheets: number
  grades: number
  promoted: number
  graduated: number
  subjectsCopied: number
  newYear: string
  graduateYear: number
}

const CONFIRM_WORD = 'LANJUTKAN'

function nameList(students: AdvanceStudent[]): string {
  return students.map((s) => s.name).join(', ')
}

/**
 * Section Pengaturan — Lanjut ke Tahun Ajaran Berikutnya.
 * HANYA memindahkan siswa dengan keputusan "naik" (kelas 1–5) dan "lulus"
 * (kelas 6). Siswa tinggal kelas / tidak lulus / belum diputuskan tetap di
 * kelasnya — daftarnya ditampilkan sebagai konfirmasi sebelum eksekusi.
 */
export function AdvanceYearSection({ onAdvanced }: { onAdvanced?: () => void }) {
  const queryClient = useQueryClient()
  const previewQ = useQuery({
    queryKey: ['advance-preview'],
    queryFn: () => apiGet<PreviewResponse>('/buku-induk/advance-year'),
  })

  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [advancing, setAdvancing] = useState(false)

  const data = previewQ.data

  // muat ulang pratinjau tiap kali dialog dibuka agar daftar keputusan mutakhir
  const { refetch } = previewQ
  useEffect(() => {
    if (open) refetch()
  }, [open, refetch])

  const nextYear = data?.next ?? ''
  const toSemester = data?.semester === '1'
  const actionTitle = toSemester ? 'Lanjut ke Semester Berikutnya' : 'Lanjut ke Tahun Ajaran Berikutnya'
  const naikCount = data?.naik.length ?? 0
  const lulusCount = data?.lulus.length ?? 0
  const repeatCount = (data?.tinggal.length ?? 0) + (data?.tidakLulus.length ?? 0)
  const belumCount = data?.belum.length ?? 0

  const typedOk = typed.trim().toUpperCase() === CONFIRM_WORD

  async function handleAdvance() {
    setAdvancing(true)
    try {
      const res = await apiPost<AdvanceResult>('/buku-induk/advance-year', {
        confirm: true,
        semester: data?.semester,
        year: data?.current,
      })
      if (res.mode === 'semester') {
        toast.success('Sekarang Semester 2', {
          description: `${res.sheets} daftar nilai diarsipkan · ${res.grades} nilai rapor dikirim ke Buku Induk`,
          duration: 10000,
        })
        setOpen(false)
        setTyped('')
        queryClient.invalidateQueries()
        onAdvanced?.()
        return
      }
      const tinggalTxt = res.tinggal.length ? ` · tinggal kelas: ${nameList(res.tinggal)}` : ''
      const tlTxt = res.tidakLulus.length ? ` · tidak lulus: ${nameList(res.tidakLulus)}` : ''
      const belumTxt = res.belum.length ? ` · belum diputuskan: ${res.belum.length} siswa` : ''
      toast.success(`Tahun pelajaran baru: ${res.newYear}`, {
        description:
          `${res.promoted} siswa naik kelas · ${res.graduated} lulusan ${res.graduateYear} · ` +
          `${res.subjectsCopied} mapel disalin · ${res.sheets} daftar nilai diarsipkan · kunjungan perpustakaan diarsipkan` +
          `${tinggalTxt}${tlTxt}${belumTxt}`,
        duration: 10000,
      })
      setOpen(false)
      setTyped('')
      queryClient.invalidateQueries()
      onAdvanced?.()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal melanjutkan tahun ajaran')
    } finally {
      setAdvancing(false)
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/80 to-orange-50/50 shadow-sm"
    >
      <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-sm">
          <School className="h-5.5 w-5.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-sm font-bold text-amber-900">
            {actionTitle}
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
              Khusus Operator
            </span>
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-800/80">
            {data && toSemester
              ? `Semester 1 TA ${data.current} berjalan. Daftar nilai dipindahkan ke Arsip Buku Daftar Nilai dan nilai rapor dikirim ke Buku Induk.`
              : data
              ? `Tahun pelajaran berjalan: TA ${data.current}. Hanya ${naikCount} siswa berkeputusan naik dan ${lulusCount} lulusan kelas 6 yang dipindahkan ke TA ${nextYear}${
                  repeatCount > 0 ? ` — ${repeatCount} siswa tinggal kelas / tidak lulus tetap di kelasnya` : ''
                }${belumCount > 0 ? ` — ${belumCount} siswa belum ada keputusan` : ''}.`
              : 'Memuat ringkasan keputusan siswa…'}
          </p>
          <p className={cn('mt-1.5 text-[11px] text-amber-700/70', toSemester && 'hidden')}>
            Keputusan naik / lulus diatur lewat menu Rapor → Keputusan (semester genap). Aksi krusial —
            dilakukan sekali di akhir tahun ajaran, dengan konfirmasi ketik.
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          disabled={!data}
          className="h-10 shrink-0 gap-1.5 rounded-xl bg-amber-600 text-white shadow-md shadow-amber-600/25 hover:bg-amber-700"
        >
          <CalendarClock className="h-4 w-4" />
          {toSemester ? 'Lanjut ke Semester 2' : `Lanjutkan ke ${nextYear || '…'}`}
        </Button>
      </div>

      {/* Dialog konfirmasi: daftar siswa yang tidak ikut naik + ketik LANJUTKAN */}
      <Dialog open={open} onOpenChange={(v) => {
        setOpen(v)
        if (!v) setTyped('')
      }}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-base">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <School className="h-4.5 w-4.5" />
              </span>
              {toSemester ? 'Lanjut ke Semester 2?' : `Lanjut ke TA ${nextYear}?`}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p>Tindakan berikut akan dijalankan sekaligus:</p>
                <ul className="space-y-1.5">
                  <li className="flex items-start gap-2">
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                    <span>
                      Daftar nilai semester {data?.semester} disimpan ke <b>Arsip Buku Daftar Nilai</b>, dan nilai rapor
                      serta rekap kehadiran dikirim ke <b>Buku Induk</b>. Pastikan nilai sudah lengkap.
                    </span>
                  </li>
                  {!toSemester && (<>
                  <li className="flex items-start gap-2">
                    <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>
                      <b>{naikCount} siswa</b> berkeputusan <b>naik</b> (kelas 1–5) naik satu tingkat.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <span>
                      <b>{lulusCount} siswa kelas 6</b> berkeputusan <b>lulus</b> berstatus Lulus (tahun lulus{' '}
                      {data?.graduateYear}) — kelas dikosongkan, sekolah lanjutan diisi manual.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                    <span>
                      Mata pelajaran TA {data?.current} disalin ke TA {nextYear}; tahun pelajaran sekolah
                      berubah menjadi <b>{nextYear}</b>, semester diatur ulang ke 1.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                    <span>
                      <b>Buku kunjungan</b> perpustakaan disimpan ke arsip TA {data?.current}.
                    </span>
                  </li>
                  </>)}
                </ul>

                {!toSemester && (<>
                {/* Siswa yang TIDAK ikut naik — sesuai permintaan: konfirmasi eksplisit */}
                {(data?.tinggal.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                      <Repeat2 className="h-4 w-4 shrink-0" />
                      {data!.tinggal.length} siswa TINGGAL KELAS — tetap di kelasnya:
                    </p>
                    <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto pr-1">
                      {data!.tinggal.map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-2 text-xs text-amber-900">
                          <span className="truncate font-semibold">{s.name}</span>
                          <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[10px]">
                            Kelas {s.className}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(data?.tidakLulus.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {data!.tidakLulus.length} siswa kelas 6 TIDAK LULUS — tetap mengulang kelas 6:
                    </p>
                    <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto pr-1">
                      {data!.tidakLulus.map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-2 text-xs text-rose-900">
                          <span className="truncate font-semibold">{s.name}</span>
                          <span className="shrink-0 rounded-md bg-rose-100 px-1.5 py-0.5 font-mono text-[10px]">
                            Kelas {s.className}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(data?.belum.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Info className="h-4 w-4 shrink-0 text-slate-500" />
                      {data!.belum.length} siswa BELUM ADA KEPUTUSAN — tidak dipindahkan:
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Tetapkan keputusan naik / tinggal / lulus lewat menu <b>Rapor → Keputusan</b> bila
                      ingin mereka ikut naik, lalu ulangi aksi ini.
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{nameList(data!.belum)}</p>
                  </div>
                )}

                <p className="flex items-start gap-2 rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  Siswa yang tinggal kelas / tidak lulus mencatat <b>daftar nilai tersendiri</b> di Buku
                  Induk untuk setiap tahun pengulangan. Riwayat nilai & kehadiran tidak berubah — tetap
                  tersimpan per tahun pelajaran.
                </p>

                </>)}

                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3">
                  <p className="flex items-start gap-1.5 text-xs font-semibold text-rose-700">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Ketik <span className="font-mono tracking-wide">LANJUTKAN</span> untuk mengonfirmasi:
                  </p>
                  <Input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value.toUpperCase())}
                    placeholder="LANJUTKAN"
                    className="mt-2 h-10 rounded-xl border-rose-200 font-mono tracking-widest"
                    aria-label="Ketik LANJUTKAN untuk konfirmasi"
                    disabled={advancing}
                    autoComplete="off"
                  />
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={advancing} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button
              onClick={handleAdvance}
              disabled={!typedOk || advancing}
              className={cn(
                'h-10 gap-1.5 rounded-xl bg-amber-600 text-white shadow-md shadow-amber-600/25 hover:bg-amber-700',
                (!typedOk || advancing) && 'pointer-events-none opacity-50'
              )}
            >
              {advancing && <Loader2 className="h-4 w-4 animate-spin" />}
              {typedOk ? (toSemester ? 'Ya, Lanjut ke Semester 2' : `Ya, Lanjutkan ke ${nextYear}`) : 'Ketik LANJUTKAN dulu'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.section>
  )
}
