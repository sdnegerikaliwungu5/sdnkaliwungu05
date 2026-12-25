'use client'

import { useRef, useState, type ReactElement } from 'react'
import { Download, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { fromSheets, toSheets } from '@/lib/jadwal/excel'
import { teacherTotalsOf } from '@/lib/jadwal/engine'
import { DAY_NAMES, DEFAULT_MAX_JP, type ElectiveGroup, type Load, type Room } from '@/lib/jadwal/types'
import { downloadSheets } from '@/lib/transfer/xlsx'
import { Field, inputClass, Panel, type Info, type StepProps } from './shared'
import { SubjectsManager } from './subjects-manager'
import { QuickLoads } from './quick-loads'

const num = (v: string, max: number) => Math.min(max, Math.max(0, Math.trunc(Number(v) || 0)))

function TeacherPicker({ info, value, onChange }: { info: Info; value: number[]; onChange: (ids: number[]) => void }) {
  const names = value.map((id) => info.teachers.find((t) => t.id === id)?.name ?? '(dihapus)')
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={`${inputClass} w-full truncate text-left`}>
          {names.join(' + ') || <span className="text-muted-foreground">Pilih guru…</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="max-h-64 w-64 overflow-y-auto p-2" align="start">
        <p className="mb-1 px-1 text-xs text-muted-foreground">Pilih lebih dari satu untuk team teaching</p>
        {info.teachers.map((t) => (
          <label key={t.id} className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm hover:bg-muted">
            <input type="checkbox" checked={value.includes(t.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, t.id].slice(0, 10) : value.filter((x) => x !== t.id))} />
            {t.name}
          </label>
        ))}
      </PopoverContent>
    </Popover>
  )
}

function RoomSelect({ rooms, value, onChange }: { rooms: Room[]; value: string; onChange: (id: string) => void }) {
  return (
    <select className={`${inputClass} w-full`} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Ruang kelas sendiri</option>
      {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
  )
}

function Loads({ doc, info, change }: StepProps) {
  const [picked, setPicked] = useState(0)
  const room = info.classes.find((c) => c.id === picked) ?? info.classes[0]
  if (!room) return <p className="text-sm text-muted-foreground">Belum ada rombel. Tambahkan di Buku Induk.</p>
  const loads = doc.data.loads.filter((l) => l.classId === room.id)
  const total = loads.reduce((a, l) => a + l.jp, 0)
  const blank = (subject: string): Load => ({
    id: crypto.randomUUID(), classId: room.id, subject, jp: 0, roomId: '', blocks: '',
    teacherIds: room.homeroomId ? [room.homeroomId] : [],
  })
  const update = (id: string, patch: Partial<Load>) => change((d) => void Object.assign(d.data.loads.find((l) => l.id === id)!, patch))

  function fill() {
    const names = info.subjects.find((s) => s.classId === room.id)?.names ?? []
    const have = new Set(loads.map((l) => l.subject.trim().toLowerCase()))
    const added = names.filter((n) => !have.has(n.toLowerCase()))
    if (!added.length) return toast.info('Semua mapel rombel ini sudah ada')
    change((d) => void d.data.loads.push(...added.map(blank)))
  }

  return (
    <Panel title="Mapel & JP per minggu" hint="Pola blok contoh 2+2+1 untuk 5 JP. Kosong = otomatis dipasangkan 2 JP.">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Kelas">
          <select className={inputClass} value={room.id} onChange={(e) => setPicked(Number(e.target.value))}>
            {info.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Button variant="outline" size="sm" className="rounded-xl" onClick={fill}>Isi dari mapel rombel</Button>
        <Button variant="outline" size="sm" className="rounded-xl" onClick={() => change((d) => void d.data.loads.push(blank('')))}>
          <Plus className="size-4" /> Mapel
        </Button>
        <span className="ml-auto text-sm font-medium">{total} JP/minggu</span>
      </div>
      {loads.map((l) => (
        <div key={l.id} className="grid grid-cols-2 gap-2 rounded-xl border p-2 sm:grid-cols-[2fr_70px_2fr_1.5fr_100px_auto]">
          <Field label="Mata pelajaran">
            <input className={inputClass} maxLength={80} value={l.subject} onChange={(e) => update(l.id, { subject: e.target.value })} />
          </Field>
          <Field label="JP">
            <input className={inputClass} type="number" min={0} max={60} value={l.jp || ''} onChange={(e) => update(l.id, { jp: num(e.target.value, 60) })} />
          </Field>
          <Field label="Guru"><TeacherPicker info={info} value={l.teacherIds} onChange={(teacherIds) => update(l.id, { teacherIds })} /></Field>
          <Field label="Ruangan"><RoomSelect rooms={doc.data.rooms} value={l.roomId} onChange={(roomId) => update(l.id, { roomId })} /></Field>
          <Field label="Pola blok">
            <input className={inputClass} maxLength={60} placeholder="otomatis" value={l.blocks} onChange={(e) => update(l.id, { blocks: e.target.value })} />
          </Field>
          <div className="flex items-end justify-between gap-2">
            <label className="flex h-10 items-center gap-1 text-xs" title="Blok boleh terpotong istirahat">
              <input type="checkbox" checked={!!l.allowSplit} onChange={(e) => update(l.id, { allowSplit: e.target.checked })} />
              boleh terpotong
            </label>
            <Button variant="ghost" size="icon" aria-label="Hapus mapel"
              onClick={() => change((d) => {
                d.data.loads = d.data.loads.filter((x) => x.id !== l.id)
                d.placed = d.placed.filter((p) => p.ref !== l.id)
              })}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      ))}
    </Panel>
  )
}

function Teachers({ doc, info, change }: StepProps) {
  const totals = teacherTotalsOf(doc.data)
  const rule = (id: number) => doc.data.teachers[id] ?? { maxJp: DEFAULT_MAX_JP, days: {} }
  const update = (id: number, fn: (r: ReturnType<typeof rule>) => void) =>
    change((d) => fn((d.data.teachers[id] ??= { maxJp: DEFAULT_MAX_JP, days: {} })))
  return (
    <Panel title="Guru: beban maksimal & jam kesediaan" hint="Jam kosong berarti tersedia sepanjang hari.">
      {info.teachers.map((t) => (
        <details key={t.id} className="rounded-xl border p-2">
          <summary className="cursor-pointer text-sm font-medium">
            {t.name} <span className="font-normal text-muted-foreground">· {totals.get(t.id) ?? 0}/{rule(t.id).maxJp} JP</span>
          </summary>
          <div className="mt-2 space-y-2">
            <label className="flex items-center gap-2 text-sm">
              Beban maksimal
              <input className={`${inputClass} w-20`} type="number" min={0} max={80} value={rule(t.id).maxJp}
                onChange={(e) => update(t.id, (r) => void (r.maxJp = num(e.target.value, 80)))} />
              JP/minggu
            </label>
            {DAY_NAMES.slice(1).map((name, i) => {
              const day = i + 1
              const d = rule(t.id).days[day] ?? {}
              const set = (patch: typeof d) => update(t.id, (r) => {
                const next = { ...r.days[day], ...patch }
                if (!next.from) delete next.from
                if (!next.to) delete next.to
                if (!next.off) delete next.off
                if (Object.keys(next).length) r.days[day] = next
                else delete r.days[day]
              })
              return (
                <div key={name} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-14">{name}</span>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!d.off} onChange={(e) => set({ off: e.target.checked })} /> libur</label>
                  <input className={inputClass} type="time" aria-label={`${name} dari`} disabled={d.off} value={d.from ?? ''} onChange={(e) => set({ from: e.target.value })} />
                  –
                  <input className={inputClass} type="time" aria-label={`${name} sampai`} disabled={d.off} value={d.to ?? ''} onChange={(e) => set({ to: e.target.value })} />
                </div>
              )
            })}
          </div>
        </details>
      ))}
    </Panel>
  )
}

function Rooms({ doc, change }: StepProps) {
  return (
    <Panel title="Ruangan, lab, lapangan" hint="Isi hanya tempat yang dipakai bergantian. Ruang kelas biasa tidak perlu.">
      {doc.data.rooms.map((r, i) => (
        <div key={r.id} className="flex gap-2">
          <input className={`${inputClass} flex-1`} maxLength={60} value={r.name} aria-label="Nama ruangan"
            onChange={(e) => change((d) => void (d.data.rooms[i].name = e.target.value))} />
          <select className={inputClass} value={r.type} aria-label="Jenis"
            onChange={(e) => change((d) => void (d.data.rooms[i].type = e.target.value as Room['type']))}>
            <option value="kelas">Kelas</option><option value="lab">Lab</option>
            <option value="lapangan">Lapangan</option><option value="lain">Lain</option>
          </select>
          <Button variant="ghost" size="icon" aria-label="Hapus ruangan"
            onClick={() => change((d) => {
              d.data.rooms.splice(i, 1)
              for (const l of d.data.loads) if (l.roomId === r.id) l.roomId = ''
              for (const g of d.data.groups) for (const o of g.options) if (o.roomId === r.id) o.roomId = ''
            })}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" className="rounded-xl"
        onClick={() => change((d) => void d.data.rooms.push({ id: crypto.randomUUID(), name: '', type: 'lapangan' }))}>
        <Plus className="size-4" /> Ruangan
      </Button>
    </Panel>
  )
}

function Groups({ doc, info, change }: StepProps) {
  const update = (i: number, fn: (g: ElectiveGroup) => void) => change((d) => fn(d.data.groups[i]))
  const option = () => ({ id: crypto.randomUUID(), subject: '', teacherIds: [], roomId: '', nis: [] })
  return (
    <Panel title="Kelompok mapel pilihan (SMP/SMA)"
      hint="Semua pilihan dalam satu kelompok berjalan di jam yang sama, siswanya boleh dari beberapa rombel. Tidak perlu untuk SD.">
      {doc.data.groups.map((g, i) => (
        <div key={g.id} className="space-y-2 rounded-xl border p-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_80px_120px_auto]">
            <Field label="Nama kelompok"><input className={inputClass} maxLength={60} value={g.name} onChange={(e) => update(i, (x) => void (x.name = e.target.value))} /></Field>
            <Field label="JP"><input className={inputClass} type="number" min={0} max={60} value={g.jp || ''} onChange={(e) => update(i, (x) => void (x.jp = num(e.target.value, 60)))} /></Field>
            <Field label="Pola blok"><input className={inputClass} maxLength={60} placeholder="otomatis" value={g.blocks} onChange={(e) => update(i, (x) => void (x.blocks = e.target.value))} /></Field>
            <Button variant="ghost" size="icon" className="self-end" aria-label="Hapus kelompok"
              onClick={() => change((d) => {
                d.data.groups.splice(i, 1)
                d.placed = d.placed.filter((p) => p.ref !== g.id)
              })}>
              <Trash2 className="size-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="text-muted-foreground">Rombel peserta:</span>
            {info.classes.map((c) => (
              <label key={c.id} className="flex items-center gap-1">
                <input type="checkbox" checked={g.classIds.includes(c.id)}
                  onChange={(e) => update(i, (x) => void (x.classIds = e.target.checked ? [...x.classIds, c.id] : x.classIds.filter((n) => n !== c.id)))} />
                {c.name}
              </label>
            ))}
          </div>
          {g.options.map((o, j) => (
            <div key={o.id} className="grid grid-cols-1 gap-2 rounded-lg bg-muted/40 p-2 sm:grid-cols-[1.5fr_1.5fr_1.2fr_1.5fr_auto]">
              <Field label="Mapel pilihan"><input className={inputClass} maxLength={80} value={o.subject} onChange={(e) => update(i, (x) => void (x.options[j].subject = e.target.value))} /></Field>
              <Field label="Guru"><TeacherPicker info={info} value={o.teacherIds} onChange={(ids) => update(i, (x) => void (x.options[j].teacherIds = ids))} /></Field>
              <Field label="Ruangan"><RoomSelect rooms={doc.data.rooms} value={o.roomId} onChange={(id) => update(i, (x) => void (x.options[j].roomId = id))} /></Field>
              <Field label="NIS peserta (opsional)">
                <input className={inputClass} placeholder="pisahkan dengan koma" defaultValue={o.nis.join(', ')}
                  onBlur={(e) => update(i, (x) => void (x.options[j].nis = e.target.value.split(/[,;\s]+/).filter(Boolean).slice(0, 200)))} />
              </Field>
              <Button variant="ghost" size="icon" className="self-end" aria-label="Hapus pilihan" onClick={() => update(i, (x) => void x.options.splice(j, 1))}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => update(i, (x) => void x.options.push(option()))}>
            <Plus className="size-4" /> Pilihan
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" className="rounded-xl"
        onClick={() => change((d) => void d.data.groups.push({
          id: crypto.randomUUID(), name: `Pilihan ${d.data.groups.length + 1}`, classIds: [], jp: 0, blocks: '', options: [option(), option()],
        }))}>
        <Plus className="size-4" /> Kelompok pilihan
      </Button>
    </Panel>
  )
}

type DataView = (props: StepProps & { year: string; onSubjectsChanged: () => void }) => ReactElement

const TABS: { label: string; view: DataView }[] = [
  { label: 'Isi Cepat', view: QuickLoads },
  { label: 'Mata Pelajaran', view: SubjectsManager },
  { label: 'Rincian per Kelas', view: Loads },
  { label: 'Guru', view: Teachers },
  { label: 'Ruangan', view: Rooms },
  { label: 'Pilihan SMA', view: Groups },
]

export function DataStep(props: StepProps & { year: string; onSubjectsChanged: () => void }) {
  const [tab, setTab] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  const View = TABS[tab].view

  async function importFile(f: File) {
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer())
      const sheets = Object.fromEntries(
        wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, defval: '', raw: false })])
      )
      const out = fromSheets(props.doc.data, props.info, sheets)
      if (out.errors.length) return toast.error(`Impor dibatalkan. ${out.errors.slice(0, 3).join(' • ')}`)
      if (!confirm(`Impor ${out.rows} baris? Mapel kelas yang ada di berkas akan diganti.`)) return
      props.change((d) => {
        d.data = out.data
        const ids = new Set([...out.data.loads, ...out.data.groups].map((x) => x.id))
        d.placed = d.placed.filter((p) => ids.has(p.ref))
      })
      toast.success('Data jadwal diimpor')
    } catch {
      toast.error('Berkas tidak bisa dibaca')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t, i) => (
          <Button key={t.label} size="sm" variant={tab === i ? 'default' : 'outline'} className="rounded-xl" onClick={() => setTab(i)}>{t.label}</Button>
        ))}
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => downloadSheets('data-jadwal.xlsx', toSheets(props.doc.data, props.info))}>
          <Download className="size-4" /> Ekspor data
        </Button>
        <Button size="sm" variant="ghost" onClick={() => file.current?.click()}><Upload className="size-4" /> Impor data</Button>
        <input ref={file} type="file" accept=".xlsx,.xls" className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void importFile(f)
          }} />
      </div>
      <View {...props} />
    </div>
  )
}
