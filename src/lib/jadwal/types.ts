/** Modul Jadwal Pelajaran — bentuk data. Hari: 1 = Senin … 6 = Sabtu */
export const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const

export interface Break {
  afterJp: number
  minutes: number
}
export interface Ceremony {
  name: string
  minutes: number
  countsJp: boolean
}
export interface DayRule {
  jp?: number
  start?: string
  /** batas jam pulang */
  end?: string
  breaks?: Break[]
  /** null = tidak ada upacara/pembiasaan */
  ceremony?: Ceremony | null
}
export interface LevelRule extends DayRule {
  schoolDays?: 5 | 6
  days?: Record<string, DayRule>
}
export interface Settings {
  schoolDays: 5 | 6
  base: Required<Pick<DayRule, 'jp' | 'start' | 'end' | 'breaks'>>
  days: Record<string, DayRule>
  levels: Record<string, LevelRule>
}

export interface Room {
  id: string
  name: string
  type: 'kelas' | 'lab' | 'lapangan' | 'lain'
}
export interface TeacherRule {
  maxJp: number
  /** tidak ada entri = tersedia sepanjang hari */
  days: Record<string, { off?: boolean; from?: string; to?: string }>
}
export interface Load {
  id: string
  classId: number
  subject: string
  jp: number
  /** lebih dari satu = team teaching */
  teacherIds: number[]
  roomId: string
  /** pola blok, cth "2+2+1"; kosong = otomatis */
  blocks: string
  /** blok boleh terpotong istirahat */
  allowSplit?: boolean
}
export interface Option {
  id: string
  subject: string
  teacherIds: number[]
  roomId: string
  /** NIS peserta (opsional, untuk cek siswa ganda) */
  nis: string[]
}
/** Mapel pilihan: semua opsi berjalan paralel, siswa lintas rombel */
export interface ElectiveGroup {
  id: string
  name: string
  classIds: number[]
  jp: number
  blocks: string
  options: Option[]
}
export interface Preferences {
  pjokPagi: boolean
  mtkBukanAkhir: boolean
  mapelTidakMenumpuk: boolean
  jamKosongGuru: boolean
}
/** satu blok pelajaran di jadwal */
export interface Placed {
  id: string
  /** id beban mengajar atau kelompok pilihan */
  ref: string
  day: number
  /** menit sejak 00:00 */
  start: number
  end: number
  n: number
  locked?: boolean
}
export interface ScheduleData {
  settings: Settings
  rooms: Room[]
  teachers: Record<string, TeacherRule>
  loads: Load[]
  groups: ElectiveGroup[]
}
export interface ScheduleDoc {
  data: ScheduleData
  placed: Placed[]
  prefs: Preferences
}

export const DEFAULT_MAX_JP = 40

/** Default SD: 07.00, 3 JP, istirahat, 2 JP, istirahat, sisanya; Jumat selesai ≤ 11.30 */
export const DEFAULT_SETTINGS: Settings = {
  schoolDays: 6,
  base: {
    jp: 35,
    start: '07:00',
    end: '12:10',
    breaks: [
      { afterJp: 3, minutes: 15 },
      { afterJp: 5, minutes: 15 },
    ],
  },
  days: {
    '1': { ceremony: { name: 'Upacara', minutes: 35, countsJp: true } },
    '5': { end: '11:30' },
  },
  levels: {},
}

export const emptyData = (): ScheduleData => ({
  settings: structuredClone(DEFAULT_SETTINGS),
  rooms: [],
  teachers: {},
  loads: [],
  groups: [],
})

export const DEFAULT_PREFS: Preferences = {
  pjokPagi: true,
  mtkBukanAkhir: true,
  mapelTidakMenumpuk: true,
  jamKosongGuru: true,
}
export const emptyDoc = (): ScheduleDoc => ({ data: emptyData(), placed: [], prefs: { ...DEFAULT_PREFS } })
