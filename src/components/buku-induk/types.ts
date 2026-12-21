/** Tipe & helper bersama modul Buku Induk (klien) */

export interface BukuStudent {
  id: number
  nis: string
  nisn: string | null
  name: string
  gender: string
  classId: number | null
  classroom?: { name: string; level: number } | null
  birthPlace: string | null
  birthDate: string | null
  address: string | null
  fatherName: string | null
  motherName: string | null
  guardianName: string | null
  parentName: string | null
  parentPhone: string | null
  status: string
  graduateYear: number | null
  nextSchool: string | null
  transferYear: number | null
  transferSchool: string | null
  /** pas foto (data URL) — hanya tersedia di detail/export, bukan daftar */
  photo?: string | null
  // Formulir Buku Induk A–D
  religion?: string | null
  nationality?: string | null
  siblings?: number | null
  fatherEducation?: string | null
  fatherAddress?: string | null
  motherEducation?: string | null
  motherAddress?: string | null
  guardianRelation?: string | null
  guardianEducation?: string | null
  guardianJob?: string | null
  entryType?: string | null
  prevOrigin?: string | null
  prevSchoolName?: string | null
  prevSchoolAddress?: string | null
  prevTransferSchool?: string | null
  prevTransferClass?: number | null
  entryDate?: string | null
  entryClass?: number | null
  transferFromClass?: number | null
  transferAcceptDate?: string | null
  transferAcceptClass?: number | null
}

/** Kemajuan kelas (naik/tinggal/lulus) — seksi E formulir */
export interface ProgressRow {
  classLevel: number
  academicYear: string | null
  result: string | null // 'naik' | 'tinggal' | 'lulus' | 'tidak-lulus'
  decisionDate: string | null
}

export interface GradeRecordRow {
  id: number
  classLevel: number
  semester: number
  academicYear: string
  score: number | null
  subject: { id: number; name: string; order: number }
}

export interface AttendanceRow {
  id: number
  classLevel: number
  semester: number
  academicYear: string
  sick: number
  permit: number
  absent: number
}

export interface StudentDetail extends BukuStudent {
  photo?: string | null
  gradeRecords: GradeRecordRow[]
  semAttendance: AttendanceRow[]
  classProgress: ProgressRow[]
  ijazahNumber?: string | null
  ijazahScores?: string | null
}

/** Satu blok riwayat: kelas + semester + TA → mapel sebagai kolom */
export interface SemesterHistory {
  key: string
  classLevel: number
  semester: number
  academicYear: string
  subjects: { name: string; score: number | null }[]
  attendance: { sick: number; permit: number; absent: number } | null
}

/**
 * Susun riwayat akademik dari detail siswa.
 * Urutan: Kelas 1 Smt 1, Kelas 1 Smt 2, … Kelas 6 Smt 2 — hanya semester dengan data.
 * Mapel diurutkan sesuai urutan master mapel tahun tersebut.
 */
export function buildSemesterHistory(detail: {
  gradeRecords: GradeRecordRow[]
  semAttendance: AttendanceRow[]
}): SemesterHistory[] {
  const blocks = new Map<
    string,
    {
      classLevel: number
      semester: number
      academicYear: string
      subjects: Map<string, { name: string; order: number; score: number | null }>
      attendance: { sick: number; permit: number; absent: number } | null
    }
  >()

  for (const g of detail.gradeRecords) {
    const key = `${g.classLevel}-${g.semester}-${g.academicYear}`
    if (!blocks.has(key)) {
      blocks.set(key, {
        classLevel: g.classLevel,
        semester: g.semester,
        academicYear: g.academicYear,
        subjects: new Map(),
        attendance: null,
      })
    }
    blocks.get(key)!.subjects.set(g.subject.name, {
      name: g.subject.name,
      order: g.subject.order,
      score: g.score,
    })
  }
  for (const a of detail.semAttendance) {
    const key = `${a.classLevel}-${a.semester}-${a.academicYear}`
    if (!blocks.has(key)) {
      blocks.set(key, {
        classLevel: a.classLevel,
        semester: a.semester,
        academicYear: a.academicYear,
        subjects: new Map(),
        attendance: null,
      })
    }
    blocks.get(key)!.attendance = { sick: a.sick, permit: a.permit, absent: a.absent }
  }

  return [...blocks.values()]
    .sort((a, b) => a.classLevel - b.classLevel || a.semester - b.semester)
    .map((b) => ({
      key: `${b.classLevel}-${b.semester}-${b.academicYear}`,
      classLevel: b.classLevel,
      semester: b.semester,
      academicYear: b.academicYear,
      subjects: [...b.subjects.values()].sort((x, y) => x.order - y.order || x.name.localeCompare(y.name)),
      attendance: b.attendance,
    }))
}

/** Data export lengkap (dari /api/buku-induk/export) */
export interface ExportStudent {
  id: number
  nis: string
  nisn: string | null
  name: string
  gender: string
  className: string | null
  classLevel: number | null
  birthPlace: string | null
  birthDate: string | null
  address: string | null
  fatherName: string | null
  motherName: string | null
  guardianName: string | null
  parentPhone: string | null
  status: string
  graduateYear: number | null
  nextSchool: string | null
  transferYear: number | null
  transferSchool: string | null
  /** pas foto (data URL) — tampil di PDF Buku Induk Lengkap */
  photo?: string | null
  // Formulir Buku Induk A–D
  religion: string | null
  nationality: string | null
  siblings: number | null
  fatherEducation: string | null
  fatherAddress: string | null
  motherEducation: string | null
  motherAddress: string | null
  guardianRelation: string | null
  guardianEducation: string | null
  guardianJob: string | null
  entryType: string | null
  prevOrigin: string | null
  prevSchoolName: string | null
  prevSchoolAddress: string | null
  prevTransferSchool: string | null
  prevTransferClass: number | null
  entryDate: string | null
  entryClass: number | null
  transferFromClass: number | null
  transferAcceptDate: string | null
  transferAcceptClass: number | null
  // Formulir Buku Induk E
  ijazahNumber: string | null
  ijazahScores: string | null
  progress: ProgressRow[]
  history: { classLevel: number; semester: number; academicYear: string; subject: string; score: number | null }[]
  attendance: { classLevel: number; semester: number; academicYear: string; sick: number; permit: number; absent: number }[]
}

export interface ExportData {
  school: {
    name: string
    address: string
    city: string
    province: string
    npsn: string
    principal: string
    academicYear: string
    /** kop surat resmi (bisa disesuaikan di Pengaturan) — dipakai kop PDF Buku Induk */
    kopLine1?: string | null
    kopLine2?: string | null
    kopLine3?: string | null
    kopAddress?: string | null
    kopContact?: string | null
    kopLogo?: string | null
  }
  subjectsByYear: Record<string, { id: number; name: string; order: number }[]>
  students: ExportStudent[]
  total: number
}

/** Riwayat untuk PDF — pakai struktur SemesterHistory dari data export */
export function buildHistoryFromExport(s: ExportStudent, subjectsByYear: ExportData['subjectsByYear']): SemesterHistory[] {
  return buildSemesterHistory({
    gradeRecords: s.history.map((h, i) => ({
      id: i,
      classLevel: h.classLevel,
      semester: h.semester,
      academicYear: h.academicYear,
      score: h.score,
      subject: {
        id: 0,
        name: h.subject,
        order: subjectsByYear[h.academicYear]?.find((x) => x.name === h.subject)?.order ?? 0,
      },
    })),
    semAttendance: s.attendance.map((a, i) => ({
      id: i,
      classLevel: a.classLevel,
      semester: a.semester,
      academicYear: a.academicYear,
      sick: a.sick,
      permit: a.permit,
      absent: a.absent,
    })),
  })
}

export const STATUS_LABEL: Record<string, string> = {
  Aktif: 'Aktif',
  Lulus: 'Lulus',
  Mutasi: 'Mutasi',
  Pindah: 'Mutasi',
  Keluar: 'Mutasi',
}

export const STATUS_BADGE: Record<string, string> = {
  Aktif: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  Lulus: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  Mutasi: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
}

export function displayStatus(s: string): string {
  return STATUS_LABEL[s] ?? s
}
