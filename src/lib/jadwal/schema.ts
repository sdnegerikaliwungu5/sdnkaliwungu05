/** Validasi dokumen jadwal yang dikirim ke server */
import { z } from 'zod'
import type { ScheduleDoc } from './types'

const id = z.string().min(1).max(80)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const jp = z.number().int().min(0).max(60)
const breaks = z.array(z.object({ afterJp: z.number().int().min(1).max(20), minutes: z.number().int().min(1).max(120) })).max(6)
const ceremony = z.object({ name: z.string().max(40), minutes: z.number().int().min(1).max(120), countsJp: z.boolean() }).nullable()
const dayRule = z.object({
  jp: z.number().int().min(20).max(90).optional(),
  start: time.optional(),
  end: time.optional(),
  breaks: breaks.optional(),
  ceremony: ceremony.optional(),
})
const schoolDays = z.union([z.literal(5), z.literal(6)])
const teacherIds = z.array(z.number().int().positive()).max(10)

const doc = z.object({
  data: z.object({
    settings: z.object({
      schoolDays,
      base: z.object({ jp: z.number().int().min(20).max(90), start: time, end: time, breaks }),
      days: z.record(z.string(), dayRule),
      levels: z.record(z.string(), dayRule.extend({ schoolDays: schoolDays.optional(), days: z.record(z.string(), dayRule).optional() })),
    }),
    rooms: z.array(z.object({ id, name: z.string().max(60), type: z.enum(['kelas', 'lab', 'lapangan', 'lain']) })).max(100),
    teachers: z.record(
      z.string(),
      z.object({
        maxJp: z.number().int().min(0).max(80),
        days: z.record(z.string(), z.object({ off: z.boolean().optional(), from: time.optional(), to: time.optional() })),
      })
    ),
    loads: z
      .array(z.object({ id, classId: z.number().int(), subject: z.string().max(80), jp, teacherIds, roomId: z.string().max(80), blocks: z.string().max(60), allowSplit: z.boolean().optional() }))
      .max(800),
    groups: z
      .array(
        z.object({
          id,
          name: z.string().max(60),
          classIds: z.array(z.number().int()).max(20),
          jp,
          blocks: z.string().max(60),
          options: z.array(z.object({ id, subject: z.string().max(80), teacherIds, roomId: z.string().max(80), nis: z.array(z.string().max(30)).max(200) })).max(12),
        })
      )
      .max(40),
  }),
  placed: z
    .array(z.object({ id: z.string().max(120), ref: id, day: z.number().int().min(1).max(6), start: z.number().int().min(0).max(1440), end: z.number().int().min(0).max(1440), n: z.number().int().min(1).max(20), locked: z.boolean().optional() }))
    .max(3000),
  prefs: z.object({ pjokPagi: z.boolean(), mtkBukanAkhir: z.boolean(), mapelTidakMenumpuk: z.boolean(), jamKosongGuru: z.boolean() }),
})

export function parseDoc(value: unknown): ScheduleDoc | null {
  const out = doc.safeParse(value)
  return out.success ? (out.data as ScheduleDoc) : null
}
