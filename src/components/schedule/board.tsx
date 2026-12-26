'use client'

import { Fragment, useState } from 'react'
import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { toast } from 'sonner'
import { DAY_NAMES, dayGrid, schoolDays, subjectColor, toTime, type Placed } from '@/lib/jadwal/model'
import { moveBlock } from '@/lib/jadwal/move'
import { cn } from '@/lib/utils'
import { Chip, inputClass, nameMaps, type BoardData } from './shared'

/** susunan baris satu minggu: jumlah JP terbanyak & posisi istirahat */
export function weekGrid({ config, placed }: Pick<BoardData, 'config' | 'placed'>) {
  const days = schoolDays(config).map((day) => ({ day, ...dayGrid(config, day) }))
  const rows = Math.max(1, ...placed.map((p) => p.jp + p.n - 1))
  return { days, rows, breaks: config.breaks.map((b) => b.afterJp).filter((n) => n < rows) }
}

export function Board({ onChange, ...board }: BoardData & { onChange: (placed: Placed[]) => void }) {
  const { data, config, lessons, placed } = board
  const names = nameMaps(data)
  const [mode, setMode] = useState<'kelas' | 'guru'>('kelas')
  const [classId, setClassId] = useState(data.classes[0]?.id ?? 0)
  const teachers = data.teachers.filter((t) => lessons.some((l) => l.teacherId === t.id))
  const [teacherId, setTeacherId] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
  )
  const teacher = teacherId || teachers[0]?.id || 0
  const lessonOf = (p: Placed) => lessons.find((l) => l.classId === p.classId && l.subjectId === p.subjectId)
  const editable = mode === 'kelas'
  const shown = placed.filter((p) => (editable ? p.classId === classId : lessonOf(p)?.teacherId === teacher))
  const { days, rows, breaks } = weekGrid(board)
  const allIds = data.subjects.map((s) => s.id)

  function move(id: string, day: number, jp: number) {
    const res = moveBlock({ config, classes: data.classes, lessons, teacherNames: names.teachers }, placed, id, day, jp)
    if ('error' in res) toast.error(res.error)
    else onChange(res.placed)
    setPicked(null)
  }
  function dragEnd({ active, over }: DragEndEvent) {
    if (!over) return
    const [day, jp] = String(over.id).split(':').map(Number)
    move(String(active.id), day, jp)
  }
  const tap = (day: number, jp: number, id?: string) => {
    if (!editable) return
    if (picked && picked !== id) move(picked, day, jp)
    else setPicked(picked ? null : (id ?? null))
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Chip on={mode === 'kelas'} onClick={() => setMode('kelas')}>Per kelas</Chip>
        <Chip on={mode === 'guru'} onClick={() => { setMode('guru'); setPicked(null) }}>Per guru</Chip>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        {editable ? (
          data.classes.map((c) => (
            <Chip key={c.id} on={c.id === classId} onClick={() => { setClassId(c.id); setPicked(null) }}>{c.name}</Chip>
          ))
        ) : (
          <select className={inputClass} value={teacher} onChange={(e) => setTeacherId(Number(e.target.value))} aria-label="Pilih guru">
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
      </div>
      {editable && (
        <p className="text-xs text-muted-foreground">
          {picked ? 'Sekarang ketuk tempat tujuan (atau ketuk lagi untuk batal).' : 'Geser pelajaran untuk memindahkan atau menukar. Di HP: tekan-tahan lalu geser, atau ketuk pelajaran lalu ketuk tujuannya.'}
        </p>
      )}
      <DndContext sensors={sensors} onDragEnd={dragEnd}>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <table className="w-full table-fixed border-separate border-spacing-1" style={{ minWidth: 70 + days.length * 108 }}>
            <thead>
              <tr className="text-xs text-slate-600">
                <th className="w-14 font-semibold">JP</th>
                {days.map((d) => <th key={d.day} className="rounded-lg bg-slate-100 py-1.5 font-bold">{DAY_NAMES[d.day]}</th>)}
              </tr>
            </thead>
            <tbody>
              {config.habits.some((h) => h.days.some((d) => d <= config.days)) && (
                <tr className="text-center text-[11px] text-slate-500">
                  <td />
                  {days.map((d) => (
                    <td key={d.day} className="rounded-lg bg-amber-50 py-1">
                      {d.gaps.filter((g) => g.afterJp === 0).map((g, i) => <div key={i}>{g.label} {toTime(g.start)}</div>)}
                    </td>
                  ))}
                </tr>
              )}
              {Array.from({ length: rows }, (_, i) => i + 1).map((jp) => (
                <Fragment key={jp}>
                  <tr className="h-16">
                    <th className="text-xs font-semibold text-slate-400">{jp}</th>
                    {days.map((d) => {
                      const block = shown.filter((p) => p.day === d.day && p.jp <= jp && jp < p.jp + p.n)
                      if (block.length && block[0].jp !== jp) return null
                      const slot = d.slots[jp - 1]
                      const p = block[0]
                      const end = p ? d.slots[p.jp + p.n - 2] : slot
                      const time = slot && end ? `${toTime(slot.start)}–${toTime(end.end)}` : ''
                      const lesson = p && lessonOf(p)
                      const sub = !p ? '' : editable
                        ? (lesson?.teacherId ? names.teachers[lesson.teacherId] : '')
                        : (names.subjects[p.subjectId] ?? '')
                      const title = !p ? '' : editable ? (names.subjects[p.subjectId] ?? '(dihapus)') : `Kelas ${data.classes.find((c) => c.id === p.classId)?.name ?? '?'}`
                      return (
                        <Cell key={d.day} id={`${d.day}:${jp}`} rowSpan={p?.n ?? 1} disabled={!editable || !slot} onTap={() => tap(d.day, jp, p?.id)}
                          empty={!slot ? 'off' : time}>
                          {p && (
                            <Block id={p.id} disabled={!editable} selected={picked === p.id} style={subjectColor(p.subjectId, allIds)}
                              title={title} sub={sub} time={time} />
                          )}
                        </Cell>
                      )
                    })}
                  </tr>
                  {breaks.includes(jp) && (
                    <tr className="text-center text-[11px] text-slate-500">
                      <td />
                      {days.map((d) => {
                        const gap = d.gaps.find((g) => g.afterJp === jp)
                        return <td key={d.day} className="rounded-lg bg-slate-50 py-0.5">{gap ? `Istirahat ${toTime(gap.start)}` : ''}</td>
                      })}
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </DndContext>
    </div>
  )
}

function Cell({ id, rowSpan, disabled, empty, onTap, children }: {
  id: string
  rowSpan: number
  disabled: boolean
  empty: string
  onTap: () => void
  children?: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled })
  return (
    <td ref={setNodeRef} rowSpan={rowSpan} onClick={onTap} className={cn('h-px rounded-xl align-top', isOver && 'ring-2 ring-teal-500')}>
      {children || (
        <div className={cn('flex h-full min-h-16 items-center justify-center rounded-xl text-[10px] text-slate-300', empty !== 'off' && 'border border-dashed border-slate-200')}>
          {empty === 'off' ? '' : empty}
        </div>
      )}
    </td>
  )
}

function Block({ id, disabled, selected, style, title, sub, time }: {
  id: string
  disabled: boolean
  selected: boolean
  style: React.CSSProperties
  title: string
  sub: string
  time: string
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id, disabled })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}
      style={{ ...style, transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}
      className={cn('flex h-full min-h-16 select-none flex-col justify-center rounded-xl border px-2 py-1 text-center',
        !disabled && 'cursor-grab', selected && 'ring-2 ring-slate-800', isDragging && 'relative z-20 opacity-90 shadow-xl')}>
      <span className="text-xs font-bold leading-tight">{title}</span>
      {sub && <span className="truncate text-[10px] opacity-80">{sub}</span>}
      <span className="text-[10px] opacity-60">{time}</span>
    </div>
  )
}
