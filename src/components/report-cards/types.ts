import type { PredicateThresholds, RaporPeriod, RaporWeights } from '@/lib/grade-math'
import type { RaporDocData, RaporDocStudent } from './rapor-document'

export interface RaporSubject extends Omit<RaporDocStudent['subjects'][number], never> {
  tpCount: number
  rataTp: number | null
  sts: number | null
  sas: number | null
}

export interface RaporStudent extends RaporDocStudent {
  nis: string
  gender: string
  subjects: RaporSubject[]
  average: number | null
  capaian: Record<string, number>
}

export interface ReportResponse extends RaporDocData {
  period: RaporPeriod
  weights: RaporWeights
  predicates: PredicateThresholds
  kegiatan: { id: number; name: string; dimensions: string[] }[]
  students: RaporStudent[]
}

export interface ClassItem {
  id: number
  name: string
  level: number
  studentCount: number
}

export interface PeriodProps {
  classId: string
  className: string
  semester: string
  year: string
}

export interface PrintItem {
  key: string
  student: RaporStudent
  data: ReportResponse
}
