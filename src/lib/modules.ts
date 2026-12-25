import {
  LayoutDashboard,
  GraduationCap,
  ClipboardCheck,
  FileSpreadsheet,
  Award,
  UsersRound,
  Wallet,
  PiggyBank,
  BookOpen,
  Package,
  Mail,
  UserPlus,
  Megaphone,
  CalendarDays,
  Settings2,
  type LucideIcon,
} from 'lucide-react'

export type ModuleKey =
  | 'dashboard'
  | 'students'
  | 'attendance'
  | 'grades'
  | 'report-cards'
  | 'teachers'
  | 'finance'
  | 'savings'
  | 'library'
  | 'inventory'
  | 'letters'
  | 'ppdb'
  | 'announcements'
  | 'schedule'
  | 'settings'

export type ModuleGroup = 'utama' | 'pembelajaran' | 'administrasi' | 'lainnya'

export interface ModuleMeta {
  key: ModuleKey
  name: string
  desc: string
  icon: LucideIcon
  /** Hex accent color (module identity) */
  color: string
  group: ModuleGroup
  keywords: string[]
  /** Icon chip classes */
  chip: string
  /** Soft tinted background */
  soft: string
  /** Text color */
  text: string
  /** Tinted border */
  border: string
  /** Hover surface */
  hover: string
}

export const MODULES: ModuleMeta[] = [
  {
    key: 'dashboard',
    name: 'Dashboard',
    desc: 'Ringkasan sekolah hari ini',
    icon: LayoutDashboard,
    color: '#617CD1',
    group: 'utama',
    keywords: ['home', 'beranda', 'ringkasan', 'statistik'],
    chip: 'bg-brand-100 text-brand-700',
    soft: 'bg-brand-50',
    text: 'text-brand-700',
    border: 'border-brand-200',
    hover: 'hover:bg-brand-50',
  },
  {
    key: 'students',
    name: 'Buku Induk',
    desc: 'Data induk & riwayat siswa',
    icon: GraduationCap,
    color: '#2563EB',
    group: 'pembelajaran',
    keywords: ['siswa', 'murid', 'buku induk', 'data siswa', 'nis', 'nisn', 'lulusan', 'alumni', 'mutasi', 'riwayat'],
    chip: 'bg-blue-100 text-blue-700',
    soft: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    hover: 'hover:bg-blue-50',
  },
  {
    key: 'attendance',
    name: 'Absensi',
    desc: 'Catat kehadiran siswa setiap hari',
    icon: ClipboardCheck,
    color: '#0891B2',
    group: 'pembelajaran',
    keywords: ['absen', 'kehadiran', 'hadir', 'sakit', 'izin', 'alpha'],
    chip: 'bg-cyan-100 text-cyan-700',
    soft: 'bg-cyan-50',
    text: 'text-cyan-700',
    border: 'border-cyan-200',
    hover: 'hover:bg-cyan-50',
  },
  {
    key: 'grades',
    name: 'Nilai',
    desc: 'Input dan kelola nilai siswa',
    icon: FileSpreadsheet,
    color: '#16A34A',
    group: 'pembelajaran',
    keywords: ['nilai', 'nilai siswa', 'tp', 'tujuan pembelajaran', 'sumatif', 'asesmen', 'sts', 'asts', 'sas', 'asas', 'ulangan', 'score'],
    chip: 'bg-green-100 text-green-700',
    soft: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    hover: 'hover:bg-green-50',
  },
  {
    key: 'report-cards',
    name: 'Rapor',
    desc: 'Lihat dan cetak rapor siswa',
    icon: Award,
    color: '#7C3AED',
    group: 'pembelajaran',
    keywords: ['rapor', 'raport', 'report card', 'cetak', 'semester'],
    chip: 'bg-violet-100 text-violet-700',
    soft: 'bg-violet-50',
    text: 'text-violet-700',
    border: 'border-violet-200',
    hover: 'hover:bg-violet-50',
  },
  {
    key: 'schedule',
    name: 'Jadwal Pelajaran',
    desc: 'Susun jadwal otomatis tanpa bentrok',
    icon: CalendarDays,
    color: '#0D9488',
    group: 'administrasi',
    keywords: ['jadwal', 'pelajaran', 'roster', 'jp', 'jam'],
    chip: 'bg-teal-100 text-teal-700',
    soft: 'bg-teal-50',
    text: 'text-teal-700',
    border: 'border-teal-200',
    hover: 'hover:bg-teal-50',
  },
  {
    key: 'teachers',
    name: 'Data Guru',
    desc: 'Guru dan tenaga pendidik',
    icon: UsersRound,
    color: '#0D9488',
    group: 'administrasi',
    keywords: ['guru', 'pegawai', 'teacher', 'nip', 'pendidik'],
    chip: 'bg-teal-100 text-teal-700',
    soft: 'bg-teal-50',
    text: 'text-teal-700',
    border: 'border-teal-200',
    hover: 'hover:bg-teal-50',
  },
  {
    key: 'finance',
    name: 'Keuangan',
    desc: 'Pemasukan dan pengeluaran sekolah',
    icon: Wallet,
    color: '#059669',
    group: 'administrasi',
    keywords: ['keuangan', 'uang', 'kas', 'spp', 'bos', 'pemasukan', 'pengeluaran', 'finance'],
    chip: 'bg-emerald-100 text-emerald-700',
    soft: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    hover: 'hover:bg-emerald-50',
  },
  {
    key: 'savings',
    name: 'Tabungan',
    desc: 'Kelola tabungan siswa',
    icon: PiggyBank,
    color: '#D97706',
    group: 'administrasi',
    keywords: ['tabungan', 'setor', 'tarik', 'saldo', 'savings'],
    chip: 'bg-amber-100 text-amber-700',
    soft: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    hover: 'hover:bg-amber-50',
  },
  {
    key: 'library',
    name: 'Perpustakaan',
    desc: 'Koleksi buku dan peminjaman',
    icon: BookOpen,
    color: '#4F46E5',
    group: 'administrasi',
    keywords: ['perpustakaan', 'buku', 'peminjaman', 'library', 'book'],
    chip: 'bg-indigo-100 text-indigo-700',
    soft: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
    hover: 'hover:bg-indigo-50',
  },
  {
    key: 'inventory',
    name: 'Inventaris',
    desc: 'Pantau barang dan aset sekolah',
    icon: Package,
    color: '#EA580C',
    group: 'administrasi',
    keywords: ['inventaris', 'aset', 'barang', 'sarana', 'prasarana', 'inventory'],
    chip: 'bg-orange-100 text-orange-700',
    soft: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    hover: 'hover:bg-orange-50',
  },
  {
    key: 'letters',
    name: 'Surat Sekolah',
    desc: 'Buat dan kelola surat resmi',
    icon: Mail,
    color: '#E11D48',
    group: 'administrasi',
    keywords: ['surat', 'letter', 'keterangan', 'izin', 'undangan', 'pemberitahuan'],
    chip: 'bg-rose-100 text-rose-700',
    soft: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    hover: 'hover:bg-rose-50',
  },
  {
    key: 'ppdb',
    name: 'PPDB',
    desc: 'Penerimaan peserta didik baru',
    icon: UserPlus,
    color: '#0284C7',
    group: 'lainnya',
    keywords: ['ppdb', 'pendaftaran', 'peserta didik baru', 'pendaftar', 'siswa baru'],
    chip: 'bg-sky-100 text-sky-700',
    soft: 'bg-sky-50',
    text: 'text-sky-700',
    border: 'border-sky-200',
    hover: 'hover:bg-sky-50',
  },
  {
    key: 'announcements',
    name: 'Pengumuman',
    desc: 'Sampaikan informasi ke warga sekolah',
    icon: Megaphone,
    color: '#C026D3',
    group: 'lainnya',
    keywords: ['pengumuman', 'announcement', 'berita', 'info', 'kabar'],
    chip: 'bg-fuchsia-100 text-fuchsia-700',
    soft: 'bg-fuchsia-50',
    text: 'text-fuchsia-700',
    border: 'border-fuchsia-200',
    hover: 'hover:bg-fuchsia-50',
  },
  {
    key: 'settings',
    name: 'Pengaturan',
    desc: 'Profil sekolah dan preferensi',
    icon: Settings2,
    color: '#475569',
    group: 'lainnya',
    keywords: ['pengaturan', 'settings', 'profil sekolah', 'akun'],
    chip: 'bg-slate-100 text-slate-700',
    soft: 'bg-slate-50',
    text: 'text-slate-700',
    border: 'border-slate-200',
    hover: 'hover:bg-slate-50',
  },
]

export const MODULE_MAP: Record<string, ModuleMeta> = Object.fromEntries(
  MODULES.map((m) => [m.key, m])
)

export const MODULE_GROUPS: { key: ModuleGroup; label: string; desc: string }[] = [
  { key: 'utama', label: 'Utama', desc: '' },
  { key: 'pembelajaran', label: 'Pembelajaran', desc: 'Belajar & mengajar' },
  { key: 'administrasi', label: 'Administrasi', desc: 'Data & dokumen sekolah' },
  { key: 'lainnya', label: 'Lainnya', desc: 'Fitur pendukung' },
]

export function getModule(key: string | null | undefined): ModuleMeta {
  return MODULE_MAP[key ?? 'dashboard'] ?? MODULES[0]
}

/**
 * Hak akses modul: `allowed === null | undefined` → semua modul (akun penuh);
 * array → hanya modul dengan key di dalamnya.
 * Pengecualian: modul 'settings' SELALU bisa diakses — Pengaturan adalah titik
 * masuk pengaturan pribadi setiap akun (Profil Saya, Menu Bawah, Tentang
 * Lahseko). Seksi data sekolah disembunyikan untuk guru di SettingsWorkspace
 * dan diblokir di level API (403), jadi whitelist tanpa 'settings' tetap
 * aman sekaligus tetap bisa membuka Pengaturan.
 */
export function canAccessModule(allowed: string[] | null | undefined, key: string): boolean {
  if (key === 'settings') return true
  if (allowed === null || allowed === undefined) return true
  if (!allowed.length) return false
  return allowed.includes(key)
}

/** Daftar modul yang boleh dibuka pengguna (memperhatikan hak akses) */
export function accessibleModules(allowed: string[] | null | undefined): ModuleMeta[] {
  return MODULES.filter((m) => canAccessModule(allowed, m.key))
}

/** Modul pertama yang boleh diakses — dipakai sebagai rute cadangan */
export function firstAccessibleModule(allowed: string[] | null | undefined): ModuleMeta {
  return accessibleModules(allowed)[0] ?? MODULES[0]
}

/** Menu bawah (mobile) pengguna: pilihan pribadi ∩ modul yang boleh dibuka */
export function mobileNavForUser(
  picked: ModuleKey[],
  allowed: string[] | null | undefined,
  fallback: ModuleKey[] = ['dashboard', 'students', 'attendance', 'grades']
): ModuleKey[] {
  const source = picked.length ? picked : fallback
  const filtered = source.filter((k) => canAccessModule(allowed, k))
  return filtered.length ? filtered : [firstAccessibleModule(allowed).key]
}

/** Mobile bottom-nav shortcuts (thumb-reachable) */
export const MOBILE_NAV_KEYS: ModuleKey[] = ['dashboard', 'students', 'attendance', 'grades']

export function searchModules(query: string): ModuleMeta[] {
  const q = query.toLowerCase().trim()
  if (!q) return MODULES
  return MODULES.filter(
    (m) =>
      m.name.toLowerCase().includes(q) ||
      m.desc.toLowerCase().includes(q) ||
      m.keywords.some((k) => k.includes(q))
  )
}
