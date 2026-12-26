'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { Lock, LockOpen, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { remainingBlocks, validate, type Source } from '@/lib/jadwal/engine'
import { toTime, type Period } from '@/lib/jadwal/time'
import { swapInDay } from '@/lib/jadwal/tidy'
import { DAY_NAMES, type Placed } from '@/lib/jadwal/types'
import { viewOptions, lessonText, lessonsFor, type ViewType } from './view'
import { inputClass, type StepProps } from './shared'

type Picked = { id: string } | { ref: string; n: number } | null

export function BoardStep({ doc, info, ctx, change, editable }: StepProps & { editable: boolean }) {
  const [type, setType] = useState<ViewType>('class')
  const [chosen, setChosen] = useState('')
  const [picked, setPicked] = useState<Picked>(null)
  const report = useMemo(() => validate(ctx, doc.placed, info.teachers), [ctx, doc.placed, info.teachers])
  const options = viewOptions(type, doc, info)
  const id = options.some((o) => o.id === chosen) ? chosen : (options[0]?.id ?? '')
  const canMove = editable && type === 'class'
  const days = [1, 2, 3, 4, 5, 6].filter((d) => info.classes.some((c) => ctx.days.get(c.id)?.has(d)))
  const mine = lessonsFor(ctx, doc.placed, type, id)
  const selected = picked && 'id' in picked ? doc.placed.find((p) => p.id === picked.id) : undefined

  /** pindahkan pilihan ke JP ke-index pada hari tsb (untuk kelas yang sedang dilihat) */
  function place(day: number, jp: Period[], index: number, what: Picked = picked) {
    if (!canMove || !what) return
    const current = 'id' in what ? doc.placed.find((p) => p.id === what.id) : undefined
    if (current?.locked) return toast.error('Blok ini dikunci')
    const source = ctx.byRef.get(current?.ref ?? ('ref' in what ? what.ref : ''))
    if (!source?.classIds.includes(Number(id))) return
    const n = current?.n ?? ('n' in what ? what.n : 0)
    const slot = jp.slice(index, index + n)
    if (slot.length < n) return toast.error(`Tidak muat: blok ${n} JP melewati jam pulang`)
    const spot = { day, start: slot[0].start, end: slot[n - 1].end }
    change((d) => {
      const found = current && d.placed.find((p) => p.id === current.id)
      if (found) Object.assign(found, spot)
      else d.placed.push({ id: crypto.randomUUID(), ref: source.ref, n, ...spot })
    })
    setPicked(null)
  }

  /** tukar tempat dua blok yang sama panjang (kelas yang sedang dilihat) */
  function swap(target: Placed, what: Picked) {
    if (!canMove || !what) return
    const from = 'id' in what ? doc.placed.find((p) => p.id === what.id) : undefined
    if (!from) return toast.error('Kotak itu sudah terisi. Geser ke kotak yang kosong.')
    if (from.id === target.id) return
    if (from.locked || target.locked) return toast.error('Blok ini dikunci')
    if (from.n !== target.n) {
      // beda panjang: hanya dalam hari yang sama, urutannya ditukar lalu dirapatkan
      if (from.day !== target.day) return toast.error(`Beda hari hanya bisa ditukar bila sama panjang (${from.n} JP dan ${target.n} JP)`)
      const periods = ctx.days.get(Number(id))?.get(from.day)?.periods ?? []
      const today = mine.map((x) => x.p).filter((p) => p.day === from.day)
      const next = swapInDay(periods, today, from.id, target.id)
      if (!next) return toast.error('Tidak bisa ditukar: ada pelajaran yang akan terpotong istirahat')
      if (next.some((p) => p.locked && today.find((o) => o.id === p.id)!.start !== p.start)) return toast.error('Ada blok terkunci yang akan bergeser')
      change((d) => void (d.placed = d.placed.map((p) => next.find((x) => x.id === p.id) ?? p)))
      return setPicked(null)
    }
    const a = { day: from.day, start: from.start, end: from.end }
    const b = { day: target.day, start: target.start, end: target.end }
    change((d) => {
      Object.assign(d.placed.find((p) => p.id === from.id)!, b)
      Object.assign(d.placed.find((p) => p.id === target.id)!, a)
    })
    setPicked(null)
  }

  function card(p: Placed, s: Source, height = 1) {
    const why = report.byId[p.id]
    const text = lessonText(s, type, info, doc.data)
    const active = selected?.id === p.id
    return (
      <button key={p.id} type="button" draggable={canMove && !p.locked}
        onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}
        onDragOver={(e) => canMove && e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          const raw = e.dataTransfer.getData('text/plain')
          swap(p, raw.startsWith('tray|') ? { ref: '', n: 0 } : { id: raw })
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (!editable) return
          // sudah ada blok terpilih → ketuk blok lain untuk menukar
          if (canMove && selected && !active) return swap(p, picked)
          setPicked(active ? null : { id: p.id })
        }}
        style={{ minHeight: height * 58 }}
        className={`w-full rounded-lg border p-1.5 text-left text-xs ${why ? 'border-rose-400 bg-rose-100 text-rose-900' : 'border-teal-200 bg-teal-50 text-teal-900'} ${active ? 'ring-2 ring-foreground' : ''}`}>
        <span className="flex items-center gap-1 font-semibold">{p.locked && <Lock className="size-3" />}{text.title}</span>
        <span className="block opacity-80">{text.sub}</span>
        <span className="block opacity-60">{toTime(p.start)}–{toTime(p.end)}</span>
        {why && <span className="mt-0.5 block font-medium">{why.join('; ')}</span>}
      </button>
    )
  }

  function column(day: number) {
    const today = mine.filter((x) => x.p.day === day).sort((a, b) => a.p.start - b.p.start)
    if (type !== 'class') return today.map((x) => card(x.p, x.s))
    const periods = ctx.days.get(Number(id))?.get(day)?.periods
    if (!periods) return <p className="text-xs text-muted-foreground">Libur</p>
    const jp = periods.filter((p) => p.type === 'jp')
    const shown = new Set<string>()
    const out: ReactNode[] = []
    for (let i = 0; i < periods.length; i++) {
      const period = periods[i]
      if (period.type !== 'jp') {
        out.push(<div key={period.start} className="rounded-md bg-muted px-1.5 py-1 text-[11px] text-muted-foreground">{period.label} {toTime(period.start)}–{toTime(period.end)}</div>)
        continue
      }
      const index = jp.indexOf(period)
      const here = today.filter((x) => x.p.start < period.end && period.start < x.p.end)
      here.forEach((x) => shown.add(x.p.id))
      // blok yang sama pada JP berurutan digabung jadi satu kartu tinggi
      let span = 1
      if (here.length === 1) {
        while (periods[i + 1]?.type === 'jp') {
          const next = today.filter((x) => x.p.start < periods[i + 1].end && periods[i + 1].start < x.p.end)
          if (next.length !== 1 || next[0].p.id !== here[0].p.id) break
          i++
          span++
        }
      }
      out.push(
        <div key={period.start}
          onClick={() => place(day, jp, index)}
          onDragOver={(e) => canMove && e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const raw = e.dataTransfer.getData('text/plain')
            const tray = raw.match(/^tray\|(.+)\|(\d+)$/)
            place(day, jp, index, tray ? { ref: tray[1], n: Number(tray[2]) } : { id: raw })
          }}
          className="space-y-1">
          {here.length ? here.map((x) => card(x.p, x.s, span)) : (
            <div className={`flex h-[58px] items-center justify-center rounded-lg border border-dashed text-[11px] text-muted-foreground ${picked && canMove ? 'cursor-pointer border-teal-500 bg-teal-50/50' : ''}`}>
              JP {period.no} · {toTime(period.start)}
            </div>
          )}
        </div>
      )
    }
    const stray = today.filter((x) => !shown.has(x.p.id))
    return [...out, ...stray.map((x) => card(x.p, x.s))]
  }

  const tray = canMove
    ? ctx.list.filter((s) => s.classIds.includes(Number(id))).flatMap((s) => remainingBlocks(s, doc.placed).map((n, i) => ({ s, n, key: `${s.ref}-${i}` })))
    : []

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {(['class', 'teacher', 'room'] as const).map((t) => (
          <Button key={t} size="sm" variant={type === t ? 'default' : 'outline'} className="rounded-xl"
            onClick={() => { setType(t); setPicked(null) }}>
            {t === 'class' ? 'Per kelas' : t === 'teacher' ? 'Per guru' : 'Per ruangan'}
          </Button>
        ))}
        <select className={inputClass} value={id} onChange={(e) => { setChosen(e.target.value); setPicked(null) }} aria-label="Pilih">
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </div>

      {!report.ok && doc.placed.length > 0 && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          Jadwal belum sah: {Object.keys(report.byId).length} blok bermasalah, {report.missing.reduce((a, m) => a + m.jp, 0)} JP belum terpasang.
          {report.general.slice(0, 5).map((x) => <div key={x}>• {x}</div>)}
        </div>
      )}
      {report.notes.length > 0 && (
        <details className="text-sm text-amber-700">
          <summary className="cursor-pointer">{report.notes.length} catatan pemerataan jam (tidak wajib diperbaiki)</summary>
          {report.notes.map((x) => <div key={x}>• {x}</div>)}
        </details>
      )}
      {report.ok && <p className="text-sm text-emerald-700">Jadwal memenuhi semua aturan wajib.</p>}

      {editable && type === 'class' && (
        <p className="text-xs text-muted-foreground">Ubah jadwal: geser blok, atau ketuk blok lalu ketuk tujuannya. Kotak kosong = pindah, blok lain = tukar tempat.</p>
      )}
      {selected && (
        <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2 text-sm shadow-sm">
          <b>{ctx.byRef.get(selected.ref)?.label}</b> {DAY_NAMES[selected.day]} {toTime(selected.start)}
          <Button size="sm" variant="outline" className="ml-auto rounded-xl"
            onClick={() => change((d) => {
              const p = d.placed.find((x) => x.id === selected.id)!
              p.locked = !p.locked
            })}>
            {selected.locked ? <><LockOpen className="size-4" /> Buka kunci</> : <><Lock className="size-4" /> Kunci</>}
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl" disabled={selected.locked}
            onClick={() => { change((d) => void (d.placed = d.placed.filter((p) => p.id !== selected.id))); setPicked(null) }}>
            <Trash2 className="size-4" /> Keluarkan
          </Button>
        </div>
      )}

      {tray.length > 0 && (
        <div className="flex flex-wrap gap-2 rounded-xl border border-dashed p-2">
          <span className="w-full text-xs font-medium text-muted-foreground">Belum terpasang</span>
          {tray.map(({ s, n, key }) => (
            <button key={key} type="button" draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', `tray|${s.ref}|${n}`)}
              onClick={() => setPicked({ ref: s.ref, n })}
              className={`rounded-lg border px-2 py-1 text-xs ${picked && 'ref' in picked && picked.ref === s.ref && picked.n === n ? 'ring-2 ring-foreground' : ''}`}>
              {s.label} · {n} JP
            </button>
          ))}
        </div>
      )}

      <div className="overflow-x-auto pb-2">
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(130px, 1fr))` }}>
          {days.map((d) => (
            <div key={d} className="space-y-1">
              <p className="rounded-lg bg-muted py-1 text-center text-sm font-semibold">{DAY_NAMES[d]}</p>
              {column(d)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
