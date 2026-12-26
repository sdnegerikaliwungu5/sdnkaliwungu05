'use client'

import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { buildLessons, dayGrid, toTime } from '@/lib/jadwal/model'
import { Card, Chip, NumberInput, inputClass, type StepProps } from './shared'

export function StepTime({ data, config, change }: StepProps) {
  const levels = [...new Set(data.classes.map((c) => c.level))].sort()
  const used = data.subjects.filter((s) => data.classes.some((c) => data.classSubjects[c.id]?.includes(s.id)))
  const has = (level: number, subjectId: number) => data.classes.some((c) => c.level === level && data.classSubjects[c.id]?.includes(subjectId))
  const total = (level: number) => used.reduce((a, s) => a + (has(level, s.id) ? (config.jp[`${s.id}:${level}`] ?? 0) : 0), 0)
  const lessons = buildLessons(config, data.classes, data.classSubjects)
  const preview = dayGrid({ ...config, habits: [], maxEnd: {} }, 1).slots

  return (
    <div className="space-y-4">
      <Card title="Waktu sekolah">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <p className="mb-1 text-xs font-medium text-slate-600">Hari sekolah</p>
            <div className="flex gap-1.5">
              {([5, 6] as const).map((n) => (
                <Chip key={n} on={config.days === n} onClick={() => change((c) => void (c.days = n))}>{n} hari</Chip>
              ))}
            </div>
          </div>
          <label className="text-xs font-medium text-slate-600">
            <span className="mb-1 block">1 JP (menit)</span>
            <NumberInput label="Durasi 1 JP" value={config.jpMinutes} min={20} max={90} onChange={(v) => change((c) => void (c.jpMinutes = v ?? 35))} />
          </label>
          <label className="text-xs font-medium text-slate-600">
            <span className="mb-1 block">Jam masuk</span>
            <input type="time" className={inputClass} value={config.start} onChange={(e) => e.target.value && change((c) => void (c.start = e.target.value))} />
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-600">Istirahat</p>
          {config.breaks.map((b, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              Sesudah JP ke
              <NumberInput label="Istirahat sesudah JP ke" value={b.afterJp} min={1} max={12} className="w-16" onChange={(v) => change((c) => void (c.breaks[i].afterJp = v ?? 3))} />
              selama
              <NumberInput label="Lama istirahat (menit)" value={b.minutes} min={5} max={90} className="w-16" onChange={(v) => change((c) => void (c.breaks[i].minutes = v ?? 15))} />
              menit
              <button type="button" aria-label="Hapus istirahat" onClick={() => change((c) => void c.breaks.splice(i, 1))} className="p-1.5 text-slate-400 hover:text-rose-600">
                <X className="size-4" />
              </button>
            </div>
          ))}
          {config.breaks.length < 4 && (
            <Button type="button" variant="outline" size="sm" className="rounded-xl"
              onClick={() => change((c) => void c.breaks.push({ afterJp: Math.min(12, (c.breaks.at(-1)?.afterJp ?? 0) + 3), minutes: 15 }))}>
              <Plus className="size-4" /> Tambah istirahat
            </Button>
          )}
          {preview[0] && <p className="text-xs text-muted-foreground">Contoh: JP 1 mulai {toTime(preview[0].start)}, JP 6 selesai {toTime(preview[5]?.end ?? preview[0].end)}.</p>}
        </div>
      </Card>

      <Card title="Jumlah JP per minggu" hint="Isi angka untuk tiap mapel dan tingkat kelas. Kosongkan bila tidak diajarkan.">
        <label className="flex items-start gap-3 rounded-xl bg-teal-50/60 p-3">
          <Switch checked={config.koku} onCheckedChange={(v) => change((c) => void (c.koku = v))} className="mt-0.5 data-[state=checked]:bg-teal-600" />
          <span className="text-sm">
            <b>Kokurikuler</b>
            <span className="block text-xs text-muted-foreground">Tiap mapel dikurangi 1 JP, lalu dikumpulkan menjadi jam Kokurikuler bersama wali kelas. Mapel yang hanya 1 JP tidak dikurangi.</span>
          </span>
        </label>
        {!used.length || !levels.length ? (
          <p className="text-sm text-amber-700">{levels.length ? 'Tambahkan mata pelajaran dulu di langkah 1.' : 'Belum ada data kelas (rombel).'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-y-1 text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="sticky left-0 bg-white text-left font-medium">Mata pelajaran</th>
                  {levels.map((n) => <th key={n} className="px-1 font-medium">Kelas {n}</th>)}
                </tr>
              </thead>
              <tbody>
                {used.map((s) => (
                  <tr key={s.id}>
                    <th className="sticky left-0 min-w-32 bg-white pr-2 text-left font-medium">{s.name}</th>
                    {levels.map((n) => (
                      <td key={n} className="px-1 text-center">
                        {has(n, s.id) ? (
                          <NumberInput label={`JP ${s.name} kelas ${n}`} value={config.jp[`${s.id}:${n}`] || undefined} min={0} max={20} className="h-9 w-14 px-1"
                            onChange={(v) => change((c) => void (c.jp[`${s.id}:${n}`] = v ?? 0))} />
                        ) : <span className="text-slate-300">–</span>}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="font-bold">
                  <th className="sticky left-0 bg-white text-left">Total</th>
                  {levels.map((n) => <td key={n} className="text-center">{total(n)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        )}
        {config.koku && (
          <p className="text-xs text-muted-foreground">
            Kokurikuler: {data.classes.map((c) => `${c.name} ${lessons.find((l) => l.classId === c.id && l.subjectId === 0)?.jp ?? 0} JP`).join(' · ')}
          </p>
        )}
      </Card>
    </div>
  )
}
