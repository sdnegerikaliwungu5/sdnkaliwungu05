'use client'

import { useState } from 'react'
import { capacity } from '@/lib/jadwal/time'
import type { Load } from '@/lib/jadwal/types'
import { inputClass, Panel, type StepProps } from './shared'

const key = (s: string) => s.trim().toLowerCase()
const toJp = (v: string) => Math.min(60, Math.max(0, Math.trunc(Number(v) || 0)))

/**
 * Isian cepat: satu tabel mapel × kelas. Cukup ketik JP per minggu;
 * guru otomatis wali kelas kecuali mapel itu dipegang guru khusus.
 */
export function QuickLoads({ doc, info, ctx, change }: StepProps) {
  /** pilihan guru per mapel yang belum punya isian JP (0 = wali kelas) */
  const [picked, setPicked] = useState<Record<string, number>>({})

  const names = new Map<string, string>()
  for (const s of info.subjects) for (const n of s.names) names.set(key(n), n)
  const has = (classId: number, subject: string) =>
    !!info.subjects.find((s) => s.classId === classId)?.names.some((n) => key(n) === subject)
  const find = (loads: Load[], classId: number, subject: string) =>
    loads.find((l) => l.classId === classId && key(l.subject) === subject)
  const homeroom = (classId: number) => info.classes.find((c) => c.id === classId)?.homeroomId ?? null

  /** guru mapel: id, 0 = wali kelas masing-masing, -1 = berbeda-beda */
  function teacherOf(subject: string) {
    const mine = doc.data.loads.filter((l) => key(l.subject) === subject)
    if (!mine.length) return picked[subject] ?? 0
    if (mine.every((l) => l.teacherIds.join() === String(homeroom(l.classId) ?? ''))) return 0
    const first = mine[0].teacherIds
    return first.length === 1 && mine.every((l) => l.teacherIds.join() === String(first[0])) ? first[0] : -1
  }
  const idsFor = (classId: number, teacher: number) => {
    const id = teacher > 0 ? teacher : homeroom(classId)
    return id ? [id] : []
  }

  function setJp(subject: string, classIds: number[], jp: number) {
    const teacher = teacherOf(subject)
    change((d) => {
      for (const classId of classIds) {
        const load = find(d.data.loads, classId, subject)
        if (load && jp) load.jp = jp
        else if (load) {
          d.data.loads = d.data.loads.filter((l) => l.id !== load.id)
          d.placed = d.placed.filter((p) => p.ref !== load.id)
        } else if (jp) {
          d.data.loads.push({
            id: crypto.randomUUID(), classId, subject: names.get(subject)!, jp, roomId: '', blocks: '',
            teacherIds: idsFor(classId, teacher),
          })
        }
      }
    })
  }

  function setTeacher(subject: string, teacher: number) {
    setPicked((p) => ({ ...p, [subject]: teacher }))
    change((d) => {
      for (const l of d.data.loads) if (key(l.subject) === subject) l.teacherIds = idsFor(l.classId, teacher)
    })
  }

  if (!info.classes.length) return <p className="text-sm text-muted-foreground">Belum ada rombel. Tambahkan di Buku Induk.</p>
  const noHomeroom = info.classes.filter((c) => !c.homeroomId).map((c) => c.name)

  return (
    <Panel title="Isi Cepat: jam pelajaran per minggu"
      hint="Ketik jumlah JP di tiap kotak (kosong = tidak dijadwalkan). Guru otomatis wali kelas; ganti hanya untuk mapel yang dipegang guru khusus.">
      {!names.size && <p className="text-sm text-amber-700">Belum ada mata pelajaran. Tambahkan dulu di tab Mata Pelajaran.</p>}
      {!!noHomeroom.length && (
        <p className="text-sm text-amber-700">
          Kelas {noHomeroom.join(', ')} belum punya wali kelas, jadi gurunya kosong. Pilih guru per mapel atau isi wali kelas di Buku Induk.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="sticky left-0 z-10 bg-card text-left font-medium">Mata pelajaran</th>
              <th className="text-left font-medium">Guru</th>
              <th className="font-medium" title="Isi sekali untuk semua kelas">Semua kelas</th>
              {info.classes.map((c) => <th key={c.id} className="font-medium">{c.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...names].map(([subject, label]) => {
              const teacher = teacherOf(subject)
              const mine = info.classes.filter((c) => has(c.id, subject))
              const values = mine.map((c) => find(doc.data.loads, c.id, subject)?.jp ?? 0)
              const same = values.every((v) => v === values[0]) ? values[0] : 0
              return (
                <tr key={subject}>
                  <th className="sticky left-0 z-10 bg-card pr-2 text-left font-medium">{label}</th>
                  <td>
                    <select className={`${inputClass} w-36`} value={teacher} aria-label={`Guru ${label}`}
                      onChange={(e) => setTeacher(subject, Number(e.target.value))}>
                      <option value={0}>Wali kelas</option>
                      {teacher === -1 && <option value={-1}>Berbeda per kelas</option>}
                      {info.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <input className={`${inputClass} w-16 border-dashed text-center`} inputMode="numeric" value={same || ''}
                      aria-label={`${label} semua kelas`} onChange={(e) => setJp(subject, mine.map((c) => c.id), toJp(e.target.value))} />
                  </td>
                  {info.classes.map((c) => (
                    <td key={c.id} className="text-center">
                      {has(c.id, subject) ? (
                        <input className={`${inputClass} w-14 text-center`} inputMode="numeric" aria-label={`${label} kelas ${c.name}`}
                          value={find(doc.data.loads, c.id, subject)?.jp || ''}
                          onChange={(e) => setJp(subject, [c.id], toJp(e.target.value))} />
                      ) : <span className="text-muted-foreground" title="Mapel tidak dipakai di kelas ini">–</span>}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="text-xs">
              <th className="sticky left-0 z-10 bg-card text-left">Total / kapasitas</th>
              <td /><td />
              {info.classes.map((c) => {
                const cap = [...(ctx.days.get(c.id)?.values() ?? [])].reduce((a, d) => a + capacity(d.periods), 0)
                const used = ctx.list.filter((s) => s.classIds.includes(c.id)).reduce((a, s) => a + s.jp, 0)
                return (
                  <td key={c.id} className={`text-center font-semibold ${used > cap ? 'text-rose-700' : 'text-muted-foreground'}`}>
                    {used}/{cap}
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </Panel>
  )
}
