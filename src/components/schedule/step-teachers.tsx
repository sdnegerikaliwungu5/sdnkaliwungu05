'use client'

import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, Chip, inputClass, nameMaps, toggled, uid, type StepProps } from './shared'

export function StepTeachers({ data, config, change }: StepProps) {
  const names = nameMaps(data).teachers
  const noHomeroom = data.classes.filter((c) => !c.homeroomId)

  return (
    <div className="space-y-4">
      <Card title="Wali kelas" hint="Semua mapel otomatis dipegang wali kelas. Wali kelas diatur di modul Data Guru.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.classes.map((c) => (
            <p key={c.id} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <b>{c.name}</b> · {c.homeroomId ? names[c.homeroomId] : <span className="text-amber-700">belum ada wali</span>}
            </p>
          ))}
        </div>
        {noHomeroom.length > 0 && <p className="text-xs text-amber-700">Jadwal tetap bisa dibuat; pelajaran kelas tanpa wali akan tampil tanpa nama guru.</p>}
      </Card>

      <Card title="Guru mata pelajaran (opsional)" hint="Isi hanya bila ada mapel yang tidak diajar wali kelas, mis. PJOK atau Agama. Boleh lebih dari satu guru untuk mapel yang sama di kelas berbeda.">
        {!data.teachers.length && <p className="text-sm text-muted-foreground">Data guru masih kosong. Tambahkan dulu di modul Data Guru, atau lewati langkah ini.</p>}
        {config.guru.map((g, i) => (
          <div key={g.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap gap-2">
              <select className={`${inputClass} min-w-0 flex-1 basis-40`} value={g.subjectId} aria-label="Mata pelajaran"
                onChange={(e) => change((c) => {
                  c.guru[i].subjectId = Number(e.target.value)
                  c.guru[i].classIds = []
                })}>
                <option value={0}>Pilih mata pelajaran…</option>
                {data.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select className={`${inputClass} min-w-0 flex-1 basis-40`} value={g.teacherId} aria-label="Guru"
                onChange={(e) => change((c) => void (c.guru[i].teacherId = Number(e.target.value)))}>
                <option value={0}>Pilih guru…</option>
                {data.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="button" aria-label="Hapus guru mapel" onClick={() => change((c) => void c.guru.splice(i, 1))} className="p-2 text-slate-400 hover:text-rose-600">
                <X className="size-4" />
              </button>
            </div>
            {g.subjectId > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Di kelas</span>
                {data.classes.filter((c) => data.classSubjects[c.id]?.includes(g.subjectId)).map((room) => (
                  <Chip key={room.id} on={g.classIds.includes(room.id)}
                    onClick={() => change((c) => {
                      // satu kelas hanya punya satu guru per mapel
                      c.guru.forEach((other, j) => {
                        if (j !== i && other.subjectId === g.subjectId) other.classIds = other.classIds.filter((x) => x !== room.id)
                      })
                      c.guru[i].classIds = toggled(c.guru[i].classIds, room.id)
                    })}>
                    {room.name}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={!data.teachers.length}
          onClick={() => change((c) => void c.guru.push({ id: uid(), teacherId: 0, subjectId: 0, classIds: [] }))}>
          <Plus className="size-4" /> Tambah guru mapel
        </Button>
      </Card>
    </div>
  )
}
