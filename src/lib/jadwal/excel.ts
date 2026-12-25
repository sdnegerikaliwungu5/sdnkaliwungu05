/** Data jadwal ↔ lembar Excel (beban mengajar, guru, ruangan) */
import { DAY_NAMES, DEFAULT_MAX_JP, type ElectiveGroup, type Load, type Room, type ScheduleData, type TeacherRule } from './types'

type Cell = string | number
export interface Refs {
  classes: { id: number; name: string }[]
  teachers: { id: number; nip: string | null; name: string }[]
}
const ROOM_TYPES: Room['type'][] = ['kelas', 'lab', 'lapangan', 'lain']
const low = (v: unknown) => String(v ?? '').trim().toLowerCase()
/** Penanda guru di lembar Excel: NIP, atau ID-<nomor> bila belum punya NIP */
const teacherKey = (t: { id: number; nip: string | null }) => t.nip || `ID-${t.id}`

export function toSheets(data: ScheduleData, refs: Refs) {
  const roomName = (id: string) => data.rooms.find((r) => r.id === id)?.name ?? ''
  const teacher = (id: number) => refs.teachers.find((t) => t.id === id)
  const loads: Cell[][] = [['Kelas', 'Mata Pelajaran', 'JP', 'NIP Guru', 'Nama Guru (info)', 'Ruangan', 'Pola Blok', 'Boleh Terpotong Istirahat']]
  for (const c of refs.classes) {
    for (const l of data.loads.filter((x) => x.classId === c.id)) {
      const ts = l.teacherIds.map(teacher).filter((t) => !!t)
      loads.push([c.name, l.subject, l.jp, ts.map(teacherKey).join('; '), ts.map((t) => t.name).join('; '), roomName(l.roomId), l.blocks, l.allowSplit ? 'ya' : 'tidak'])
    }
  }
  const guru: Cell[][] = [['NIP', 'Nama (info)', 'Beban Maks', ...DAY_NAMES.slice(1)]]
  for (const t of refs.teachers) {
    const rule = data.teachers[t.id]
    guru.push([
      teacherKey(t),
      t.name,
      rule?.maxJp ?? DEFAULT_MAX_JP,
      ...DAY_NAMES.slice(1).map((_, i) => {
        const d = rule?.days[i + 1]
        return d?.off ? 'libur' : d?.from || d?.to ? `${d.from ?? ''}-${d.to ?? ''}` : ''
      }),
    ])
  }
  const rooms: Cell[][] = [['Nama Ruangan', 'Jenis'], ...data.rooms.map((r) => [r.name, r.type])]
  const groups: Cell[][] = [['Kelompok', 'Kelas', 'JP', 'Pola Blok', 'Mata Pelajaran', 'NIP Guru', 'Ruangan', 'NIS Peserta']]
  for (const g of data.groups) {
    const names = g.classIds.flatMap((id) => refs.classes.find((c) => c.id === id)?.name ?? []).join('; ')
    for (const o of g.options) {
      const nips = o.teacherIds.flatMap((id) => { const t = teacher(id); return t ? teacherKey(t) : [] }).join('; ')
      groups.push([g.name, names, g.jp, g.blocks, o.subject, nips, roomName(o.roomId), o.nis.join('; ')])
    }
  }
  return [
    { name: 'Kelompok Pilihan', rows: groups },
    { name: 'Beban Mengajar', rows: loads },
    { name: 'Guru', rows: guru },
    { name: 'Ruangan', rows: rooms },
  ]
}

/** Kelas yang ada di berkas diganti bebannya; kelas lain tidak berubah */
export function fromSheets(data: ScheduleData, refs: Refs, sheets: Record<string, unknown[][]>) {
  const errors: string[] = []
  const rooms = [...data.rooms]
  const body = (name: string) => (sheets[name] ?? []).slice(1).filter((r) => r.some((v) => low(v)))
  const roomId = (name: string, type?: string) => {
    if (!name.trim()) return ''
    let room = rooms.find((r) => low(r.name) === low(name))
    if (!room) {
      room = { id: crypto.randomUUID(), name: name.trim(), type: ROOM_TYPES.find((t) => t === low(type)) ?? 'kelas' }
      rooms.push(room)
    }
    return room.id
  }
  for (const r of body('Ruangan')) roomId(String(r[0] ?? ''), String(r[1] ?? ''))

  const teachers: Record<string, TeacherRule> = { ...data.teachers }
  const byNip = new Map(refs.teachers.map((t) => [low(teacherKey(t)), t.id]))
  body('Guru').forEach((r) => {
    const id = byNip.get(low(r[0]))
    if (!id) return errors.push(`Guru: NIP ${r[0]} tidak ditemukan`)
    const days: TeacherRule['days'] = {}
    DAY_NAMES.slice(1).forEach((day, i) => {
      const v = low(r[i + 3])
      const m = v.match(/^(\d{2}:\d{2})?-(\d{2}:\d{2})?$/)
      if (v === 'libur') days[i + 1] = { off: true }
      else if (m && (m[1] || m[2])) days[i + 1] = { from: m[1], to: m[2] }
      else if (v) errors.push(`Guru ${r[0]}: ${day} "${r[i + 3]}" (pakai 07:00-12:00 atau libur)`)
    })
    teachers[id] = { maxJp: Number(r[2]) || DEFAULT_MAX_JP, days }
  })

  const added: Load[] = []
  body('Beban Mengajar').forEach((r, i) => {
    const room = refs.classes.find((c) => low(c.name) === low(r[0]))
    if (!room) return errors.push(`Baris ${i + 2}: kelas "${r[0]}" tidak ditemukan`)
    const nips = String(r[3] ?? '').split(';').map((n) => n.trim()).filter(Boolean)
    const unknown = nips.filter((n) => !byNip.has(low(n)))
    if (unknown.length) errors.push(`Baris ${i + 2}: NIP ${unknown.join(', ')} tidak ditemukan`)
    added.push({
      id: crypto.randomUUID(),
      classId: room.id,
      subject: String(r[1] ?? '').trim(),
      jp: Math.min(60, Math.max(0, Math.trunc(Number(r[2]) || 0))),
      teacherIds: nips.flatMap((n) => byNip.get(low(n)) ?? []),
      roomId: roomId(String(r[5] ?? '')),
      blocks: String(r[6] ?? '').trim(),
      allowSplit: low(r[7]) === 'ya',
    })
  })
  const replaced = new Set(added.map((l) => l.classId))
  const loads = [...data.loads.filter((l) => !replaced.has(l.classId)), ...added]

  const list = (v: unknown) => String(v ?? '').split(';').map((x) => x.trim()).filter(Boolean)
  const imported = new Map<string, ElectiveGroup>()
  body('Kelompok Pilihan').forEach((r, i) => {
    const name = String(r[0] ?? '').trim()
    const classIds = list(r[1]).flatMap((n) => refs.classes.find((c) => low(c.name) === low(n))?.id ?? [])
    if (!name || !classIds.length) return errors.push(`Kelompok Pilihan baris ${i + 2}: nama atau kelas tidak dikenali`)
    const group = imported.get(low(name)) ?? {
      id: crypto.randomUUID(),
      name,
      classIds,
      jp: Math.min(60, Math.max(0, Math.trunc(Number(r[2]) || 0))),
      blocks: String(r[3] ?? '').trim(),
      options: [],
    }
    group.options.push({
      id: crypto.randomUUID(),
      subject: String(r[4] ?? '').trim(),
      teacherIds: list(r[5]).flatMap((n) => byNip.get(low(n)) ?? []),
      roomId: roomId(String(r[6] ?? '')),
      nis: list(r[7]),
    })
    imported.set(low(name), group)
  })
  const groups = [...data.groups.filter((g) => !imported.has(low(g.name))), ...imported.values()]
  return { data: { ...data, rooms, teachers, loads, groups }, errors, rows: added.length + imported.size }
}
