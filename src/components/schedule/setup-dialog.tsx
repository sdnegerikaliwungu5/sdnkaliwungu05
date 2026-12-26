'use client'

import { useState } from 'react'
import { SimpleSetup } from '@/components/schedule/simple-setup'
import { CalendarClock, Database, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SettingsStep } from '@/components/schedule/settings-step'
import { DataStep } from '@/components/schedule/data-step'
import { CheckStep, GenerateStep } from '@/components/schedule/generate-step'
import type { StepProps } from '@/components/schedule/shared'

const STEPS = [
  { label: 'Waktu Sekolah', icon: CalendarClock, hint: 'Jam masuk, durasi JP, istirahat' },
  { label: 'Data Jadwal', icon: Database, hint: 'Mata pelajaran, guru, ruangan' },
  { label: 'Buat Jadwal', icon: Wand2, hint: 'Cek & susun otomatis' },
] as const

/**
 * Pop-up penyusun jadwal — hanya muncul bila pengguna menekan tombol Susun/Ubah.
 * Halaman utama modul selalu menampilkan jadwal yang sudah jadi.
 */
export function SetupDialog({
  open,
  step,
  onStep,
  onClose,
  year,
  semester,
  onSubjectsChanged,
  ...props
}: StepProps & {
  open: boolean
  step: number
  onStep: (i: number) => void
  onClose: () => void
  year: string
  semester: string
  onSubjectsChanged: () => void
}) {
  const [advanced, setAdvanced] = useState(false)
  if (!advanced) {
    return (
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-5xl">
          <DialogHeader className="shrink-0 border-b border-border/70 bg-muted/40 px-5 py-3.5 text-left">
            <DialogTitle className="text-base">Susun Jadwal — TA {year} · Semester {semester}</DialogTitle>
            <DialogDescription className="text-xs">Isi jam sekolah dan jumlah JP, lalu tekan satu tombol.</DialogDescription>
          </DialogHeader>
          <SimpleSetup {...props} year={year} onSubjectsChanged={onSubjectsChanged} onDone={onClose} onAdvanced={() => setAdvanced(true)} />
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-5xl">
        <DialogHeader className="shrink-0 border-b border-border/70 bg-muted/40 px-5 py-3.5 text-left">
          <DialogTitle className="text-base">Susun Jadwal — TA {year} · Semester {semester}</DialogTitle>
          <DialogDescription className="text-xs">
            Isi bertahap: atur jam sekolah, lengkapi data, lalu buat jadwalnya. Draf tersimpan otomatis — tutup kapan saja.
          </DialogDescription>
        </DialogHeader>

        {/* langkah */}
        <div className="shrink-0 overflow-x-auto border-b border-border/70 bg-card px-5 py-2.5">
          <div className="flex min-w-max items-center gap-2">
            {STEPS.map((s, i) => {
              const active = i === step
              const done = i < step
              return (
                <div key={s.label} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStep(i)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : done
                          ? 'border-teal-200 bg-teal-50 text-teal-700'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <s.icon className="size-3.5" />
                    {i + 1}. {s.label}
                    <span className={`hidden font-normal sm:inline ${active ? 'text-teal-100' : 'text-muted-foreground/70'}`}>· {s.hint}</span>
                  </button>
                  {i < STEPS.length - 1 && <span className="text-muted-foreground/50">→</span>}
                </div>
              )
            })}
          </div>
        </div>

        {/* isi langkah */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {step === 0 && <SettingsStep {...props} />}
          {step === 1 && <DataStep {...props} year={year} onSubjectsChanged={onSubjectsChanged} />}
          {step === 2 && (
            <div className="space-y-4">
              <CheckStep {...props} />
              <GenerateStep {...props} onEdit={onClose} />
            </div>
          )}
        </div>

        {/* navigasi */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/40 px-5 py-3">
          <Button variant="ghost" size="sm" className="rounded-xl" onClick={() => setAdvanced(false)}>
            Mode mudah
          </Button>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={step > 0 ? () => onStep(step - 1) : onClose}>
            {step > 0 ? '← Kembali' : 'Tutup'}
          </Button>
          <div className="flex items-center gap-2">
            {step === 2 ? (
              <Button size="sm" className="rounded-xl bg-teal-600 hover:bg-teal-700" onClick={onClose}>
                Lihat Jadwal
              </Button>
            ) : (
              <Button size="sm" className="rounded-xl bg-teal-600 hover:bg-teal-700" onClick={() => onStep(step + 1)}>
                Lanjut: {STEPS[step + 1].label} →
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
