/** Tempelkan isian yang belum terunggah ke data nilai / absensi agar layar tidak kembali ke nilai lama */
import type { SyncJob } from '@/lib/sync'

type Score = number | null
interface GradeData {
  rows: { studentId: number; tpScores: Record<string, Score>; sts: Score; sas: Score; recorded: boolean }[]
}
interface AttendanceData {
  students: { id: number; status: string | null }[]
}

export interface Sheet {
  kind: 'grades' | 'attendance'
  subjectId?: string
  semester?: string
  year?: string
  date?: string
}

export function applyJob<T>(data: T, job: SyncJob, sheet: Sheet): T {
  const b = job.body as Record<string, unknown> & { records?: Record<string, unknown>[] }
  if (job.path !== `/${sheet.kind}` || !b.records || !data) return data
  const byStudent = new Map(b.records.map((r) => [Number(r.studentId), r]))

  if (sheet.kind === 'attendance') {
    if (b.date !== sheet.date) return data
    const d = data as unknown as AttendanceData
    return {
      ...d,
      students: d.students.map((s) =>
        byStudent.has(s.id) ? { ...s, status: byStudent.get(s.id)!.status as string } : s
      ),
    } as T
  }

  if (String(b.subjectId) !== sheet.subjectId || b.semester !== sheet.semester || b.academicYear !== sheet.year) return data
  const d = data as unknown as GradeData
  return {
    ...d,
    rows: d.rows.map((row) => {
      const r = byStudent.get(row.studentId) as { tpScores?: Record<string, Score>; sts?: Score; sas?: Score } | undefined
      if (!r) return row
      const next = {
        ...row,
        tpScores: { ...row.tpScores, ...r.tpScores },
        sts: r.sts === undefined ? row.sts : r.sts,
        sas: r.sas === undefined ? row.sas : r.sas,
      }
      next.recorded = Object.values(next.tpScores).some((v) => v !== null) || next.sts !== null || next.sas !== null
      return next
    }),
  } as T
}

/** sheet yang sesuai untuk alamat GET */
export function sheetFromPath(path: string): Sheet | null {
  const [route, query] = path.split('?')
  const q = new URLSearchParams(query)
  if (route === '/grades') {
    return { kind: 'grades', subjectId: q.get('subjectId') ?? '', semester: q.get('semester') ?? '', year: q.get('year') ?? '' }
  }
  if (route === '/attendance') return { kind: 'attendance', date: q.get('date') ?? '' }
  return null
}
