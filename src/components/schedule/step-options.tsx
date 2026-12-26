'use client'

import { useState } from 'react'
import { ChevronDown, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { DAY_NAMES, KOKU, buildLessons, schoolDays } from '@/lib/jadwal/model'
import { Chip, DayChips, NumberInput, inputClass, nameMaps, toggled, uid, type StepProps } from './shared'

function Section({ title, hint, active, children }: { title: string; hint: string; active: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="text-sm font-bold text-slate-900">{title}</span>
          {active && <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">Aktif</span>}
          <span className="block text-xs text-muted-foreground">{hint}</span>
        </span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-3 border-t border-slate-100 p-4">{children}</div>}
    </section>
  )
}

const Remove = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <button type="button" aria-label={label} onClick={onClick} className="p-1.5 text-slate-400 hover:text-rose-600">
    <X className="size-4" />
  </button>
)

export function StepOptions({ data, config, change }: StepProps) {
  const names = nameMaps(data)
  const days = schoolDays(config)
  const lessons = buildLessons(config, data.classes, data.classSubjects)
  const teachers = data.teachers.filter((t) => lessons.some((l) => l.teacherId === t.id))
  const subjects = [...data.subjects, ...(config.koku && !config.kokuDay ? [{ id: KOKU, name: 'Kokurikuler', levels: [] }] : [])]
  const [teacher, setTeacher] = useState(0)
  const rule = config.teacherRules[teacher]

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Semua di bawah ini boleh dilewati. Buka hanya yang diperlukan.</p>

      <Section title="Kokurikuler disatukan di hari tertentu" hint="Seluruh jam kokurikuler ditaruh di satu hari, mis. Sabtu." active={config.koku && !!config.kokuDay}>
        {config.koku ? (
          <div className="flex flex-wrap gap-1.5">
            <Chip on={!config.kokuDay} onClick={() => change((c) => void (c.kokuDay = 0))}>Disebar</Chip>
            {days.map((d) => (
              <Chip key={d} on={config.kokuDay === d} onClick={() => change((c) => void (c.kokuDay = d))}>{DAY_NAMES[d]}</Chip>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Aktifkan dulu Kokurikuler di langkah 2 (Waktu &amp; JP).</p>
        )}
      </Section>

      <Section title="Kegiatan pembiasaan" hint="Upacara, senam, literasi, dll. sebelum JP pertama." active={config.habits.length > 0}>
        {config.habits.map((h, i) => (
          <div key={h.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <input className={`${inputClass} min-w-0 flex-1`} value={h.name} maxLength={40} placeholder="Nama kegiatan" aria-label="Nama kegiatan"
                onChange={(e) => change((c) => void (c.habits[i].name = e.target.value))} />
              <NumberInput label="Lama kegiatan (menit)" value={h.minutes} min={5} max={120} className="w-16" onChange={(v) => change((c) => void (c.habits[i].minutes = v ?? 15))} />
              menit
              <Remove label="Hapus kegiatan" onClick={() => change((c) => void c.habits.splice(i, 1))} />
            </div>
            <DayChips days={config.days} value={h.days} onChange={(v) => change((c) => void (c.habits[i].days = v))} />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={config.habits.length >= 10}
          onClick={() => change((c) => void c.habits.push({ id: uid(), name: c.habits.length ? '' : 'Upacara', minutes: 35, days: [1] }))}>
          <Plus className="size-4" /> Tambah kegiatan
        </Button>
      </Section>

      <Section title="Jam pulang paling lambat" hint="Mis. Jumat harus pulang sebelum 11.00." active={days.some((d) => config.maxEnd[d])}>
        <div className="grid gap-2 sm:grid-cols-2">
          {days.map((d) => (
            <label key={d} className="flex items-center gap-2 text-sm">
              <span className="w-16">{DAY_NAMES[d]}</span>
              <input type="time" className={inputClass} value={config.maxEnd[d] ?? ''}
                onChange={(e) => change((c) => {
                  if (e.target.value) c.maxEnd[d] = e.target.value
                  else delete c.maxEnd[d]
                })} />
              {config.maxEnd[d] && <Remove label={`Kosongkan jam pulang ${DAY_NAMES[d]}`} onClick={() => change((c) => void delete c.maxEnd[d])} />}
            </label>
          ))}
        </div>
      </Section>

      <Section title="Mapel diutamakan di jam awal" hint="Ditaruh sebelum istirahat pertama sebisa mungkin." active={config.early.length > 0}>
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((s) => (
            <Chip key={s.id} on={config.early.includes(s.id)} onClick={() => change((c) => void (c.early = toggled(c.early, s.id)))}>{s.name}</Chip>
          ))}
        </div>
      </Section>

      <Section title="Mapel di hari tertentu" hint="Kosong = bebas hari apa saja." active={Object.values(config.onDays).some((v) => v.length)}>
        {subjects.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-2">
            <span className="w-40 truncate text-sm">{s.name}</span>
            <DayChips days={config.days} value={config.onDays[s.id] ?? []} onChange={(v) => change((c) => void (c.onDays[s.id] = v))} />
          </div>
        ))}
      </Section>

      <Section title="Beban & jam kesediaan guru" hint="Untuk guru yang hanya hadir di hari/jam tertentu." active={Object.keys(config.teacherRules).length > 0}>
        <select className={`${inputClass} w-full`} value={teacher} aria-label="Pilih guru" onChange={(e) => setTeacher(Number(e.target.value))}>
          <option value={0}>Pilih guru…</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>{t.name}{config.teacherRules[t.id] ? ' (diatur)' : ''}</option>
          ))}
        </select>
        {teacher > 0 && (
          <div className="space-y-2">
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Paling banyak
              <NumberInput key={teacher} label="Beban maksimal JP" value={rule?.maxJp} min={1} max={80} className="w-16"
                onChange={(v) => change((c) => void ((c.teacherRules[teacher] ??= {}).maxJp = v))} />
              JP seminggu (sekarang {lessons.filter((l) => l.teacherId === teacher).reduce((a, l) => a + l.jp, 0)} JP)
            </label>
            {days.map((d) => {
              const day = rule?.days?.[d]
              const set = (key: 'off' | 'from' | 'to', value: string | boolean) =>
                change((c) => {
                  const r = (c.teacherRules[teacher] ??= {})
                  const entry = { ...r.days?.[d], [key]: value || undefined }
                  r.days = { ...r.days, [d]: entry }
                })
              return (
                <div key={d} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-16">{DAY_NAMES[d]}</span>
                  <Chip on={!day?.off} onClick={() => set('off', !day?.off)}>{day?.off ? 'Tidak hadir' : 'Hadir'}</Chip>
                  {!day?.off && (
                    <>
                      <input type="time" className={`${inputClass} h-9`} value={day?.from ?? ''} aria-label={`Dari jam, ${DAY_NAMES[d]}`} onChange={(e) => set('from', e.target.value)} />
                      s.d.
                      <input type="time" className={`${inputClass} h-9`} value={day?.to ?? ''} aria-label={`Sampai jam, ${DAY_NAMES[d]}`} onChange={(e) => set('to', e.target.value)} />
                    </>
                  )}
                </div>
              )
            })}
            <Button type="button" variant="ghost" size="sm" onClick={() => change((c) => void delete c.teacherRules[teacher])}>Kembalikan ke bebas</Button>
          </div>
        )}
      </Section>

      <Section title="Ruangan khusus" hint="Lab atau lapangan yang tidak bisa dipakai dua kelas bersamaan." active={config.rooms.length > 0}>
        {config.rooms.map((room, i) => (
          <div key={room.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex gap-2">
              <input className={`${inputClass} min-w-0 flex-1`} value={room.name} maxLength={60} placeholder="Nama ruangan" aria-label="Nama ruangan"
                onChange={(e) => change((c) => void (c.rooms[i].name = e.target.value))} />
              <Remove label="Hapus ruangan" onClick={() => change((c) => void c.rooms.splice(i, 1))} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {data.subjects.map((s) => (
                <Chip key={s.id} on={room.subjectIds.includes(s.id)}
                  onClick={() => change((c) => void (c.rooms[i].subjectIds = toggled(c.rooms[i].subjectIds, s.id)))}>
                  {names.subjects[s.id]}
                </Chip>
              ))}
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={config.rooms.length >= 30}
          onClick={() => change((c) => void c.rooms.push({ id: uid(), name: '', subjectIds: [] }))}>
          <Plus className="size-4" /> Tambah ruangan
        </Button>
      </Section>

      <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Switch checked={config.onceADay} onCheckedChange={(v) => change((c) => void (c.onceADay = v))} className="mt-0.5 data-[state=checked]:bg-teal-600" />
        <span className="text-sm">
          <b>Satu mapel cukup sekali sehari</b>
          <span className="block text-xs text-muted-foreground">Agar pelajaran tersebar merata sepanjang minggu.</span>
        </span>
      </label>
    </div>
  )
}
