/** Kolom berkas Excel tiap data; dipakai bersama oleh tombol impor/ekspor dan API */
export interface Column {
  key: string
  header: string
  required?: boolean
  type?: 'date' | 'number'
  example?: string | number
}

export interface EntitySpec {
  label: string
  module: string
  columns: Column[]
  /** cara impor memperlakukan data yang sudah ada */
  rule: string
}

const c = (key: string, header: string, example: string | number = '', extra: Partial<Column> = {}): Column => ({
  key,
  header,
  example,
  ...extra,
})
const req = { required: true }
const date = { type: 'date' as const }
const num = { type: 'number' as const }

export const ENTITIES = {
  teachers: {
    label: 'Data Guru',
    module: 'teachers',
    rule: 'NIP boleh kosong. NIP yang sudah ada diperbarui; tanpa NIP dicocokkan lewat nama. Ketik NIP sebagai teks.',
    columns: [
      c('nip', 'NIP', '198501012010011001'), c('name', 'Nama', 'Siti Aminah', req), c('gender', 'L/P', 'P', req),
      c('position', 'Jabatan', 'Guru Kelas'), c('subject', 'Mata Pelajaran', 'Guru Kelas'), c('status', 'Status', 'Aktif'),
      c('birthPlace', 'Tempat Lahir', 'Cilacap'), c('birthDate', 'Tanggal Lahir', '1985-01-01', date), c('address', 'Alamat'),
      c('phone', 'Telepon'), c('email', 'Email'), c('joinYear', 'Tahun Masuk', 2010, num),
    ],
  },
  finance: {
    label: 'Keuangan',
    module: 'finance',
    rule: 'Transaksi yang sama persis tidak ditambahkan dua kali.',
    columns: [
      c('date', 'Tanggal', '2026-07-15', { ...date, ...req }), c('type', 'Jenis', 'Pemasukan', req),
      c('category', 'Kategori', 'BOS'), c('description', 'Keterangan', 'Dana BOS tahap 1', req),
      c('amount', 'Jumlah', 1000000, { ...num, ...req }),
    ],
  },
  savings: {
    label: 'Tabungan Siswa',
    module: 'savings',
    rule: 'Transaksi yang sama persis tidak ditambahkan dua kali. Penarikan tidak boleh melebihi saldo.',
    columns: [
      c('nis', 'NIS', '2020001', req), c('name', 'Nama (info)'), c('date', 'Tanggal', '2026-07-15', { ...date, ...req }),
      c('type', 'Jenis', 'Setor', req), c('amount', 'Jumlah', 5000, { ...num, ...req }), c('note', 'Catatan'),
    ],
  },
  books: {
    label: 'Koleksi Buku',
    module: 'library',
    rule: 'Kode buku yang sudah ada diperbarui.',
    columns: [
      c('code', 'Kode', 'BK-001', req), c('title', 'Judul', 'Laskar Pelangi', req), c('author', 'Penulis', 'Andrea Hirata', req),
      c('category', 'Kategori', 'Cerita Anak'), c('isbn', 'ISBN'), c('copies', 'Eksemplar', 1, num),
      c('description', 'Deskripsi', 'Kisah persahabatan anak-anak desa.'),
    ],
  },
  loans: {
    label: 'Peminjaman Buku',
    module: 'library',
    rule: 'Peminjaman dengan kode buku, peminjam, dan tanggal pinjam yang sama diperbarui. Peminjam umum: kosongkan NIS, isi Nama.',
    columns: [
      c('code', 'Kode Buku', 'BK-001', req), c('nis', 'NIS', '2020001'), c('name', 'Nama'),
      c('borrowDate', 'Tanggal Pinjam', '2026-07-15', { ...date, ...req }),
      c('dueDate', 'Jatuh Tempo', '2026-07-29', { ...date, ...req }), c('returnDate', 'Tanggal Kembali', '', date),
    ],
  },
  inventory: {
    label: 'Inventaris',
    module: 'inventory',
    rule: 'Barang dengan nama, ruangan, dan kondisi yang sama diperbarui.',
    columns: [
      c('name', 'Nama Barang', 'Meja siswa', req), c('category', 'Kategori', 'Mebeler'), c('condition', 'Kondisi', 'Baik'),
      c('quantity', 'Jumlah', 20, num), c('room', 'Ruangan', 'Kelas 2'),
    ],
  },
  letters: {
    label: 'Surat',
    module: 'letters',
    rule: 'Surat dengan nomor yang sama di tahun yang sama diperbarui.',
    columns: [
      c('number', 'Nomor', '421.2/001/SD/2026', req), c('sequence', 'Nomor Urut', 1, num),
      c('date', 'Tanggal', '2026-07-15', { ...date, ...req }), c('type', 'Jenis', 'undangan', req),
      c('title', 'Judul', 'Undangan rapat', req), c('recipient', 'Penerima', 'Orang tua siswa', req),
      c('content', 'Isi'), c('status', 'Status', 'draft'),
    ],
  },
  ppdb: {
    label: 'Pendaftar PPDB',
    module: 'ppdb',
    rule: 'Nomor pendaftaran yang sudah ada diperbarui; kosongkan untuk pendaftar baru.',
    columns: [
      c('regNumber', 'No Pendaftaran'), c('academicYear', 'Tahun Ajaran', '2027/2028'), c('fullName', 'Nama Lengkap', 'Budi', req),
      c('nisn', 'NISN'), c('gender', 'L/P', 'L', req), c('birthPlace', 'Tempat Lahir'), c('birthDate', 'Tanggal Lahir', '', date),
      c('previousSchool', 'Asal Sekolah'), c('address', 'Alamat'), c('parentName', 'Nama Orang Tua'),
      c('parentPhone', 'Telepon Orang Tua'), c('testScore', 'Nilai Tes'), c('notes', 'Catatan'),
      c('status', 'Status', 'Menunggu'), c('registeredAt', 'Tanggal Daftar', '', date),
    ],
  },
  announcements: {
    label: 'Pengumuman',
    module: 'announcements',
    rule: 'Pengumuman dengan judul dan tanggal yang sama diperbarui.',
    columns: [
      c('title', 'Judul', 'Libur semester', req), c('content', 'Isi', 'Sekolah libur…', req), c('priority', 'Prioritas', 'normal'),
      c('author', 'Penulis', 'Operator', req), c('pinned', 'Disematkan (ya/tidak)', 'tidak'), c('date', 'Tanggal', '2026-07-15', date),
    ],
  },
  school: {
    label: 'Profil Sekolah',
    module: 'settings',
    rule: 'Hanya baris pertama yang dipakai. Kolom kosong tidak mengubah apa pun. Tahun ajaran dan akun tidak ikut.',
    columns: [
      c('name', 'Nama Sekolah'), c('description', 'Deskripsi Beranda'), c('vision', 'Visi'), c('mission', 'Misi'), c('npsn', 'NPSN'), c('address', 'Alamat'), c('district', 'Kecamatan'), c('city', 'Kabupaten/Kota'),
      c('province', 'Provinsi'), c('phone', 'Telepon'), c('email', 'Email'), c('principal', 'Kepala Sekolah'),
      c('principalNip', 'NIP Kepala Sekolah'), c('kopLine1', 'Kop Baris 1'), c('kopLine2', 'Kop Baris 2'),
      c('kopLine3', 'Kop Baris 3'), c('kopAddress', 'Kop Alamat'), c('kopContact', 'Kop Kontak'),
    ],
  },
  'rapor-notes': {
    label: 'Catatan Wali Kelas',
    module: 'report-cards',
    rule: 'Dipakai berkas hasil "Ekspor" rapor: kolom NIS dan Catatan Wali Kelas yang dibaca.',
    columns: [c('nis', 'NIS', '2020001', req), c('waliNote', 'Catatan Wali Kelas', 'Pertahankan prestasimu.')],
  },
} satisfies Record<string, EntitySpec>

export type EntityKey = keyof typeof ENTITIES
export type Row = Record<string, string>

export interface ImportResult {
  added: number
  updated: number
  skipped: number
  errors: string[]
}
