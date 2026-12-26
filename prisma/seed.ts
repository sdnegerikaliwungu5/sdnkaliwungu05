/**
 * Lahseko seed — realistic Indonesian elementary school data.
 * Run: bun prisma/seed.ts
 *
 * Memakai koneksi dari src/lib/db — otomatis mendukung SQLite lokal
 * maupun Turso (DATABASE_URL=libsql://… + DATABASE_AUTH_TOKEN).
 */
import { createHash } from 'crypto'
import { db } from '../src/lib/db'

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

/* ---------- date helpers (all local, string-based) ---------- */
function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
/** last N school days (weekdays) including today */
function lastSchoolDays(n: number): string[] {
  const out: string[] = []
  const d = new Date()
  while (out.length < n) {
    if (d.getDay() >= 1 && d.getDay() <= 5) out.push(toISO(d))
    d.setDate(d.getDate() - 1)
  }
  return out.reverse() // oldest first
}

let seedState = 42
function rand(): number {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296
  return seedState / 4294967296
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)]
}
function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min
}

/* ---------- config ---------- */

const CURRENT_TA = '2025/2026' // tahun pelajaran berjalan
const CURRENT_START = 2025

/** TA string untuk tahun mulai y */
const ta = (startYear: number) => `${startYear}/${startYear + 1}`

const teachers = [
  { nip: '198503152010012003', name: 'Sari Rahayu', gender: 'P', position: 'Guru Kelas 6A', subject: 'Guru Kelas', status: 'Aktif', birthPlace: 'Bandung', birthDate: '1985-03-15', address: 'Jl. Merdeka No. 12, Bandung', phone: '081234567801', email: 'sari.rahayu@sdn3bandung.sch.id', joinYear: 2010 },
  { nip: '198207082011011002', name: 'Ahmad Fauzi', gender: 'L', position: 'Guru Matematika', subject: 'Matematika', status: 'Aktif', birthPlace: 'Garut', birthDate: '1982-07-08', address: 'Jl. Sudirman No. 56, Bandung', phone: '081345678902', email: 'ahmad.fauzi@sdn3bandung.sch.id', joinYear: 2011 },
  { nip: '197901202012011001', name: 'Budi Santoso', gender: 'L', position: 'Guru Kelas 3A', subject: 'Guru Kelas', status: 'Aktif', birthPlace: 'Cimahi', birthDate: '1979-01-20', address: 'Jl. Asia Afrika No. 34, Cimahi', phone: '082156789013', email: 'budi.santoso@sdn3bandung.sch.id', joinYear: 2012 },
  { nip: '198811252013012004', name: 'Dewi Kusuma', gender: 'P', position: 'Guru Kelas 4A', subject: 'Guru Kelas', status: 'Aktif', birthPlace: 'Bandung', birthDate: '1988-11-25', address: 'Jl. Dago No. 88, Bandung', phone: '081377788912', email: 'dewi.kusuma@sdn3bandung.sch.id', joinYear: 2013 },
  { nip: '199005172014012005', name: 'Eka Fitriani', gender: 'P', position: 'Guru Kelas 6B', subject: 'Guru Kelas', status: 'Aktif', birthPlace: 'Sumedang', birthDate: '1990-05-17', address: 'Jl. Setiabudi No. 21, Bandung', phone: '081299900112', email: 'eka.fitriani@sdn3bandung.sch.id', joinYear: 2014 },
  { nip: '198609032015011006', name: 'Fajar Nugroho', gender: 'L', position: 'Guru Olahraga', subject: 'PJOK', status: 'Aktif', birthPlace: 'Bandung', birthDate: '1986-09-03', address: 'Jl. Pasteur No. 45, Bandung', phone: '081522233344', email: 'fajar.nugroho@sdn3bandung.sch.id', joinYear: 2015 },
  { nip: '199212082016012007', name: 'Gita Handayani', gender: 'P', position: 'Guru Bahasa Inggris', subject: 'Bahasa Inggris', status: 'Aktif', birthPlace: 'Bandung', birthDate: '1992-12-08', address: 'Jl. Cihampelas No. 9, Bandung', phone: '081355566677', email: 'gita.handayani@sdn3bandung.sch.id', joinYear: 2016 },
  { nip: '198404282009011008', name: 'Hendra Gunawan', gender: 'L', position: 'Operator Sekolah', subject: 'Tata Usaha', status: 'Aktif', birthPlace: 'Cimahi', birthDate: '1984-04-28', address: 'Jl. Pahlawan No. 3, Cimahi', phone: '081211122233', email: 'hendra.gunawan@sdn3bandung.sch.id', joinYear: 2009 },
  { nip: '199506122018012009', name: 'Ratna Juwita', gender: 'P', position: 'Guru Kelas 2A', subject: 'Guru Kelas', status: 'Aktif', birthPlace: 'Bandung', birthDate: '1995-06-12', address: 'Jl. Sukajadi No. 18, Bandung', phone: '081377788900', email: 'ratna.juwita@sdn3bandung.sch.id', joinYear: 2018 },
  { nip: '199309252019012010', name: 'Yusuf Bahtiar', gender: 'L', position: 'Guru Kelas 1A', subject: 'Guru Kelas', status: 'Aktif', birthPlace: 'Garut', birthDate: '1993-09-25', address: 'Jl. Wastukencana No. 7, Bandung', phone: '081388899900', email: 'yusuf.bahtiar@sdn3bandung.sch.id', joinYear: 2019 },
]

/** student names per class: [name, gender] */
const roster: Record<string, [string, 'L' | 'P'][]> = {
  '6A': [
    ['Ahmad Faizal', 'L'], ['Anisa Rahma', 'P'], ['Budi Santoso', 'L'], ['Citra Dewi', 'P'],
    ['Dani Pratama', 'L'], ['Eka Saputra', 'L'], ['Fitriani Wulandari', 'P'], ['Galih Prakoso', 'L'],
  ],
  '6B': [
    ['Hana Putri', 'P'], ['Irfan Maulana', 'L'], ['Kartika Sari', 'P'], ['Lina Marlina', 'P'],
    ['Muhammad Rizki', 'L'], ['Nadia Safitri', 'P'], ['Oscar Pratama', 'L'], ['Putri Ayu Lestari', 'P'],
  ],
  '5A': [
    ['Qorry Danil', 'L'], ['Rani Kusumawati', 'P'], ['Satria Wibowo', 'L'], ['Tiara Amelia', 'P'],
    ['Umar Abdullah', 'L'], ['Vina Oktaviani', 'P'], ['Wahyu Ramadhan', 'L'], ['Xena Maharani', 'P'],
  ],
  '5B': [
    ['Yusuf Hamdani', 'L'], ['Zahra Aulia', 'P'], ['Bagas Setiawan', 'L'], ['Dinda Puspita', 'P'],
    ['Farhan Maulana', 'L'], ['Gita Savitri', 'P'], ['Hafiz Alfarizi', 'L'], ['Intan Permatasari', 'P'],
  ],
  '4A': [
    ['Joko Widodo', 'L'], ['Kirana Dewi', 'P'], ['Lukman Hakim', 'L'], ['Maya Anggraini', 'P'],
    ['Naufal Arkan', 'L'], ['Olivia Zahira', 'P'], ['Panji Setiawan', 'L'], ['Quinn Talita', 'P'],
  ],
  '4B': [
    ['Rizky Ramadhan', 'L'], ['Salma Nabila', 'P'], ['Teguh Santoso', 'L'], ['Ulfa Rahmawati', 'P'],
    ['Verrel Daffa', 'L'], ['Wulan Sari', 'P'], ['Yoga Pratama', 'L'], ['Zulfa Kamila', 'P'],
  ],
  '3A': [
    ['Arka Bimasena', 'L'], ['Bunga Cahyani', 'P'], ['Cakra Wijaya', 'L'], ['Dewi Anggraeni', 'P'],
    ['Elang Samudra', 'L'], ['Fanya Nazhira', 'P'], ['Ghifari Aziz', 'L'], ['Haurah Mumtazah', 'P'],
  ],
  '2A': [
    ['Abara Rizkullah', 'L'], ['Bayu Segara', 'L'], ['Cindy Halimah', 'P'], ['Danendra Wibisana', 'L'],
    ['Enola Prameswari', 'P'], ['Fathan Aryasatya', 'L'], ['Gendhis Putri', 'P'],
  ],
  '1A': [
    ['Adhisara Ratu', 'P'], ['Bimasena Pratama', 'L'], ['Cakrawala Buana', 'L'], ['Damar Wicaksana', 'L'],
    ['Elok Kirana', 'P'], ['Firmansyah Fauzan', 'L'], ['Gita Larasati', 'P'],
  ],
}

/** Alumni — lulus tahun 2025 (kelas 6 TA 2024/2025) */
const alumni2025: [string, 'L' | 'P'][] = [
  ['Raka Aditama', 'L'], ['Salsabila Putri', 'P'], ['Taufik Hidayat', 'L'], ['Umi Kalsum', 'P'],
  ['Varel Gusti', 'L'], ['Winda Astuti', 'P'], ['Yosep Adiwinata', 'L'], ['Zulkifli Ramadhan', 'L'],
  ['Alya Nurhaliza', 'P'], ['Bimo Setyawan', 'L'], ['Cantika Kirana', 'P'], ['Dimas Anggara', 'L'],
]

/** Alumni — lulus tahun 2024 (kelas 6 TA 2023/2024) */
const alumni2024: [string, 'L' | 'P'][] = [
  ['Erlangga Putra', 'L'], ['Farah Diba', 'P'], ['Gilang Ramadan', 'L'],
  ['Hesti Purwanti', 'P'], ['Ilham Nur', 'L'], ['Jihaan Alifa', 'P'],
]

/** Siswa mutasi (pindah sekolah tahun 2025) — [nama, JK, kelas saat keluar, sekolah tujuan, ada riwayat?] */
const mutasi: [string, 'L' | 'P', number, string, boolean][] = [
  ['Kevin Ardiansyah', 'L', 2, 'SDN 45 Bandung', true],
  ['Laila Ramadhani', 'P', 1, 'SDIT Al-Kautsar Bandung', false],
]

const nextSchools = [
  'SMP Negeri 1 Bandung', 'SMP Negeri 2 Bandung', 'SMP Negeri 5 Bandung',
  'SMP Negeri 13 Bandung', 'MTs Al-Hikmah Bandung', 'SMP Kartika XIX-2',
  'SMP Pasundan 2 Bandung', 'MTs Persis 16 Tarogong',
]

const birthPlaces = ['Bandung', 'Cimahi', 'Sumedang', 'Garut', 'Bekasi', 'Sukabumi']
const streets = ['Jl. Merdeka', 'Jl. Sudirman', 'Jl. Asia Afrika', 'Jl. Braga', 'Jl. Dago', 'Jl. Setiabudi', 'Jl. Cihampelas', 'Jl. Pasteur', 'Jl. Pahlawan', 'Jl. Sukajadi', 'Jl. Diponegoro', 'Jl. Wastukencana']
const fathers = ['Hendra Wijaya', 'Agus Setiawan', 'Rudi Hartono', 'Joko Prasetyo', 'Ahmad Fauzan', 'Ujang Suryana', 'Dedi Kurniawan', 'Bambang Sutrisno', 'Asep Saepudin', 'Rizal Mahendra']
const mothers = ['Siti Aminah', 'Dewi Lestari', 'Rina Marlina', 'Yuni Astuti', 'Ratna Sari', 'Ana Fitriani', 'Lia Handayani', 'Nia Ramadhani', 'Ika Puspita', 'Maya Sari']
const guardians = ['Bpk. Endang Supriatna (kakek)', 'Ibu Tuti Wulandari (nenek)', 'Bpk. Dadan Kurnia (paman)', 'Ibu Retno Palupi (tante)']
const parents = ['Bpk. Hendra', 'Ibu Siti', 'Bpk. Agus', 'Ibu Dewi', 'Bpk. Rudi', 'Ibu Rina', 'Bpk. Joko', 'Ibu Yuni', 'Bpk. Ahmad', 'Ibu Ratna', 'Bpk. Ujang', 'Ibu Ana']

const SUBJECTS = ['Matematika', 'Bahasa Indonesia', 'IPA', 'IPS', 'Bahasa Inggris']

/** tahun mulai TA yang dibutuhkan riwayat: alumni 2024 masuk kelas 1 TA 2018/2019 */
const OLDEST_YEAR = 2018

async function main() {
  console.log('🌱 Seeding Lahseko…')

  // wipe (order matters for FK)
  await db.bookLoan.deleteMany()
  await db.book.deleteMany()
  await db.savingsTransaction.deleteMany()
  await db.gradeRecord.deleteMany()
  await db.semesterAttendance.deleteMany()
  await db.subjectGrade.deleteMany()
  await db.tpScore.deleteMany()
  await db.learningObjective.deleteMany()
  await db.subject.deleteMany()
  await db.attendance.deleteMany()
  await db.student.deleteMany()
  await db.classroom.deleteMany()
  await db.teacher.deleteMany()
  await db.announcement.deleteMany()
  await db.letter.deleteMany()
  await db.financeTransaction.deleteMany()
  await db.inventoryItem.deleteMany()
  await db.ppdbApplicant.deleteMany()
  await db.user.deleteMany()
  await db.school.deleteMany()

  /* school */
  await db.school.create({
    data: {
      id: 'school',
      name: 'SDN 3 Bandung',
      npsn: '20212345',
      address: 'Jl. Pahlawan No. 45',
      district: 'Coblong',
      city: 'Kota Bandung',
      province: 'Jawa Barat',
      phone: '022-1234567',
      email: 'info@sdn3bandung.sch.id',
      principal: 'Drs. H. Ahmad Subarjo, M.Pd.',
      academicYear: CURRENT_TA,
      semester: '1',
      ppdbOpen: true,
      ppdbAnnounce: 'Pendaftaran peserta didik baru tahun ajaran 2026/2027 dibuka 1 Januari – 28 Februari 2026. Kuota 64 siswa.',
      // kop surat default
      kopLine1: 'PEMERINTAH KOTA BANDUNG',
      kopLine2: 'DINAS PENDIDIKAN',
      kopLine3: 'SDN 3 BANDUNG',
      kopAddress: 'Jl. Pahlawan No. 45, Coblong, Kota Bandung 40132',
      kopContact: 'Telp. 022-1234567 · surel: info@sdn3bandung.sch.id',
    },
  })
  console.log('  ✓ school profile')

  /* users */
  await db.user.createMany({
    data: [
      {
        email: 'sari@sdn3bandung.sch.id', password: sha256('lahseko123'), name: 'Sari Rahayu',
        role: 'guru', jabatan: 'Guru Kelas 6A', phone: '081234567801',
        // guru fokus: hanya modul yang dibutuhkan sehari-hari
        allowedModules: JSON.stringify(['dashboard', 'students', 'attendance', 'grades', 'report-cards', 'announcements']),
      },
      {
        email: 'admin@sdn3bandung.sch.id', password: sha256('admin123'), name: 'Hendra Gunawan',
        role: 'admin', jabatan: 'Operator Sekolah', phone: '081211122233',
        allowedModules: null, // semua modul
      },
    ],
  })
  console.log('  ✓ users (sari@sdn3bandung.sch.id / lahseko123)')

  /* teachers */
  const teacherRows = await Promise.all(
    teachers.map((t) => db.teacher.create({ data: t }))
  )
  console.log(`  ✓ ${teacherRows.length} teachers`)

  /* classrooms with homeroom teachers (kelas 1–6) */
  const classDefs: { name: string; level: number; homeroom: string }[] = [
    { name: '6A', level: 6, homeroom: 'Sari Rahayu' },
    { name: '6B', level: 6, homeroom: 'Eka Fitriani' },
    { name: '5A', level: 5, homeroom: 'Gita Handayani' },
    { name: '5B', level: 5, homeroom: 'Ahmad Fauzi' },
    { name: '4A', level: 4, homeroom: 'Dewi Kusuma' },
    { name: '4B', level: 4, homeroom: 'Fajar Nugroho' },
    { name: '3A', level: 3, homeroom: 'Budi Santoso' },
    { name: '2A', level: 2, homeroom: 'Ratna Juwita' },
    { name: '1A', level: 1, homeroom: 'Yusuf Bahtiar' },
  ]
  const classRows: Record<string, { id: number; level: number }> = {}
  for (const c of classDefs) {
    const ht = teacherRows.find((t) => t.name === c.homeroom)
    const row = await db.classroom.create({
      data: { name: c.name, level: c.level, homeroomTeacherId: ht?.id },
    })
    classRows[c.name] = row
  }
  console.log(`  ✓ ${classDefs.length} classrooms (kelas 1–6)`)

  /* ---------- students ---------- */
  const familyFor = (name: string) => {
    const surname = name.split(' ').slice(-1)[0]
    const father = `${pick(fathers).split(' ')[0]} ${surname}`
    const mother = `${pick(mothers).split(' ')[0]} ${surname}`
    const guardian = rand() < 0.12 ? pick(guardians) : null
    return { father, mother, guardian }
  }

  // NIS berurutan per tahun masuk (numerik-friendly)
  const nisSeq: Record<number, number> = {}
  const nextNis = (entryStart: number) => {
    nisSeq[entryStart] = (nisSeq[entryStart] ?? 0) + 1
    return `${entryStart}${String(nisSeq[entryStart]).padStart(3, '0')}`
  }

  /** siswa aktif */
  const studentRows: { id: number; name: string; class: string; level: number }[] = []
  const abilityById = new Map<number, number>()
  for (const [cls, kids] of Object.entries(roster)) {
    const level = Number(cls[0])
    for (const [name, gender] of kids) {
      const nis = nextNis(CURRENT_START - (level - 1))
      const fam = familyFor(name)
      const row = await db.student.create({
        data: {
          nis,
          nisn: `00${randInt(10000000, 99999999)}${randInt(10, 99)}`,
          name,
          gender,
          classId: classRows[cls].id,
          birthPlace: pick(birthPlaces),
          birthDate: `${CURRENT_START - level - 6}-${String(randInt(1, 12)).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}`,
          address: `${pick(streets)} No. ${randInt(1, 99)}, Bandung`,
          fatherName: fam.father,
          motherName: fam.mother,
          guardianName: fam.guardian,
          parentName: pick(parents) + ' ' + name.split(' ').slice(-1)[0],
          parentPhone: `08${randInt(11, 89)}${randInt(10000000, 99999999)}`,
          status: 'Aktif',
        },
      })
      studentRows.push({ id: row.id, name, class: cls, level })
      abilityById.set(row.id, randInt(62, 96))
    }
  }
  console.log(`  ✓ ${studentRows.length} siswa aktif`)

  /** alumni (lulus) — riwayat kelas 1–6 penuh */
  const graduateKids: { id: number; name: string; finalLevel: number; gradYear: number; ability: number }[] = []
  const gradLists: { list: [string, 'L' | 'P'][]; gradYear: number }[] = [
    { list: alumni2025, gradYear: 2025 },
    { list: alumni2024, gradYear: 2024 },
  ]
  for (const { list, gradYear } of gradLists) {
    for (const [name, gender] of list) {
      const entryStart = gradYear - 6 // kelas 1 enam tahun sebelum lulus
      const nis = nextNis(entryStart)
      const fam = familyFor(name)
      const row = await db.student.create({
        data: {
          nis,
          nisn: `00${randInt(10000000, 99999999)}${randInt(10, 99)}`,
          name,
          gender,
          classId: null,
          birthPlace: pick(birthPlaces),
          birthDate: `${gradYear - 13}-${String(randInt(1, 12)).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}`,
          address: `${pick(streets)} No. ${randInt(1, 99)}, Bandung`,
          fatherName: fam.father,
          motherName: fam.mother,
          guardianName: fam.guardian,
          parentName: pick(parents) + ' ' + name.split(' ').slice(-1)[0],
          parentPhone: `08${randInt(11, 89)}${randInt(10000000, 99999999)}`,
          status: 'Lulus',
          graduateYear: gradYear,
          nextSchool: pick(nextSchools),
        },
      })
      graduateKids.push({ id: row.id, name, finalLevel: 6, gradYear, ability: randInt(62, 96) })
    }
  }
  console.log(`  ✓ ${graduateKids.length} alumni lulusan`)

  /** siswa mutasi */
  const mutasiKids: { id: number; name: string; exitLevel: number; ability: number; hasHistory: boolean }[] = []
  for (const [name, gender, exitLevel, school, hasHistory] of mutasi) {
    const entryStart = CURRENT_START - (exitLevel - 1)
    const nis = nextNis(entryStart + 1) // masuk tahun lalu
    const fam = familyFor(name)
    const row = await db.student.create({
      data: {
        nis,
        nisn: `00${randInt(10000000, 99999999)}${randInt(10, 99)}`,
        name,
        gender,
        classId: null,
        birthPlace: pick(birthPlaces),
        birthDate: `${CURRENT_START - exitLevel - 6}-${String(randInt(1, 12)).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}`,
        address: `${pick(streets)} No. ${randInt(1, 99)}, Bandung`,
        fatherName: fam.father,
        motherName: fam.mother,
        guardianName: fam.guardian,
        parentName: pick(parents) + ' ' + name.split(' ').slice(-1)[0],
        parentPhone: `08${randInt(11, 89)}${randInt(10000000, 99999999)}`,
        status: 'Mutasi',
        transferYear: 2025,
        transferSchool: school,
      },
    })
    mutasiKids.push({ id: row.id, name, exitLevel, ability: randInt(62, 96), hasHistory })
  }
  console.log(`  ✓ ${mutasiKids.length} siswa mutasi`)

  /* ---------- mata pelajaran per tahun pelajaran ---------- */
  const subjectByYear = new Map<string, { id: number; name: string }[]>()
  for (let y = OLDEST_YEAR; y <= CURRENT_START; y++) {
    const rows = await Promise.all(
      SUBJECTS.map((name, i) =>
        db.subject.create({ data: { name, academicYear: ta(y), order: i } })
      )
    )
    subjectByYear.set(ta(y), rows)
  }
  const subjectRows = subjectByYear.get(CURRENT_TA)!
  console.log(`  ✓ ${SUBJECTS.length} mapel × ${CURRENT_START - OLDEST_YEAR + 1} tahun pelajaran`)

  /* TP hanya untuk TA berjalan (modul Nilai) */
  const TP_LIBRARY: Record<string, string[]> = {
    Matematika: [
      'Memahami konsep bilangan bulat dan operasinya',
      'Menyelesaikan masalah berkaitan pecahan',
      'Memahami sifat-sifat bangun ruang',
      'Mengolah dan menyajikan data dalam bentuk diagram',
    ],
    'Bahasa Indonesia': [
      'Memahami teks narasi dan unsur ceritanya',
      'Menulis paragraf dengan struktur yang tepat',
      'Menyimpulkan isi teks informasi',
      'Menggunakan kaidah ejaan dalam penulisan',
    ],
    IPA: [
      'Menjelaskan proses fotosintesis pada tumbuhan',
      'Menganalisis adaptasi makhluk hidup',
      'Memahami daur hidup hewan dan tumbuhan',
      'Menjelaskan interaksi makhluk hidup dengan lingkungan',
    ],
    IPS: [
      'Memahami kondisi geografis Indonesia',
      'Menganalisis kegiatan ekonomi masyarakat',
      'Mengenal keragaman budaya Nusantara',
      'Memahami perjuangan kemerdekaan Indonesia',
    ],
    'Bahasa Inggris': [
      'Memperkenalkan diri dalam bahasa Inggris',
      'Menyebutkan benda-benda di sekitar kelas',
      'Menggunakan ungkapan sapaan dan terima kasih',
      'Membaca teks pendek sederhana',
    ],
  }

  const tpRows: { id: number; subjectId: number; order: number }[] = []
  for (const s of subjectRows) {
    const titles = TP_LIBRARY[s.name] ?? []
    for (let i = 0; i < titles.length; i++) {
      const tp = await db.learningObjective.create({
        data: { subjectId: s.id, title: titles[i], order: i },
      })
      tpRows.push({ id: tp.id, subjectId: s.id, order: i })
    }
  }
  console.log(`  ✓ ${tpRows.length} TP (TA ${CURRENT_TA})`)

  /* nilai — sumatif per TP, STS, SAS (semester 1; sebagian sel kosong untuk demo) */
  const tpData: { studentId: number; tpId: number; value: number | null }[] = []
  const sgData: { studentId: number; subjectId: number; sts: number | null; sas: number | null }[] = []
  for (const s of studentRows) {
    const ability = abilityById.get(s.id) ?? 75
    for (const subject of subjectRows) {
      const offset = randInt(-8, 8)
      const base = Math.min(98, Math.max(55, ability + offset))
      const tps = tpRows.filter((t) => t.subjectId === subject.id)
      // ~85% siswa sudah isi semua TP; sisanya TP terakhir kosong (kelas masih berjalan)
      const filledAllTp = rand() < 0.85
      for (const tp of tps) {
        const isLast = tp.order === tps.length - 1
        const value = !filledAllTp && isLast ? null : Math.min(100, base + randInt(-4, 4))
        tpData.push({ studentId: s.id, tpId: tp.id, value })
      }
      // STS hampir semua terisi; SAS sebagian (semester belum selesai)
      const unfilled = rand() < 0.07
      sgData.push({
        studentId: s.id,
        subjectId: subject.id,
        sts: unfilled ? null : Math.min(100, base + randInt(-5, 5)),
        sas: unfilled || rand() < 0.45 ? null : Math.min(100, base + randInt(-5, 5)),
      })
    }
  }
  await db.tpScore.createMany({ data: tpData })
  await db.subjectGrade.createMany({ data: sgData.map((g) => ({ ...g, semester: '1', academicYear: CURRENT_TA })) })
  console.log(`  ✓ ${tpData.length} nilai TP · ${sgData.length} nilai STS/SAS`)

  /* ---------- Buku Induk: riwayat nilai + kehadiran per semester ---------- */
  interface SemBlock { studentId: number; level: number; semester: 1 | 2; yearStart: number }
  const blocks: SemBlock[] = []

  // siswa aktif: kelas 1..level sekarang; TA berjalan baru semester 1
  for (const s of studentRows) {
    for (let l = 1; l <= s.level; l++) {
      const yearStart = CURRENT_START - (s.level - l)
      const isCurrent = yearStart === CURRENT_START
      blocks.push({ studentId: s.id, level: l, semester: 1, yearStart })
      if (!isCurrent) blocks.push({ studentId: s.id, level: l, semester: 2, yearStart })
    }
  }
  // alumni: kelas 1–6 lengkap (semester 2 tahun terakhir sudah selesai karena lulus)
  for (const g of graduateKids) {
    const finalYearStart = g.gradYear - 1
    for (let l = 1; l <= 6; l++) {
      const yearStart = finalYearStart - (6 - l)
      blocks.push({ studentId: g.id, level: l, semester: 1, yearStart })
      blocks.push({ studentId: g.id, level: l, semester: 2, yearStart })
    }
  }
  // mutasi ber riwayat
  for (const m of mutasiKids) {
    if (!m.hasHistory) continue
    for (let l = 1; l <= m.exitLevel; l++) {
      const yearStart = CURRENT_START - 1 - (m.exitLevel - l)
      blocks.push({ studentId: m.id, level: l, semester: 1, yearStart })
      blocks.push({ studentId: m.id, level: l, semester: 2, yearStart })
    }
  }

  const allAbilities = new Map<number, number>([
    ...studentRows.map((s) => [s.id, abilityById.get(s.id) ?? 75] as [number, number]),
    ...graduateKids.map((g) => [g.id, g.ability] as [number, number]),
    ...mutasiKids.map((m) => [m.id, m.ability] as [number, number]),
  ])

  const gradeData: { studentId: number; subjectId: number; classLevel: number; semester: number; academicYear: string; score: number }[] = []
  const attData: { studentId: number; classLevel: number; semester: number; academicYear: string; sick: number; permit: number; absent: number }[] = []
  for (const b of blocks) {
    const subjects = subjectByYear.get(ta(b.yearStart))!
    const ability = allAbilities.get(b.studentId) ?? 75
    const drift = randInt(-6, 6)
    for (const sub of subjects) {
      // ~5% nilai belum terisi (riwayat "belum lengkap")
      if (rand() < 0.05) continue
      const score = Math.min(100, Math.max(50, ability + drift + randInt(-5, 5)))
      gradeData.push({
        studentId: b.studentId,
        subjectId: sub.id,
        classLevel: b.level,
        semester: b.semester,
        academicYear: ta(b.yearStart),
        score,
      })
    }
    // ~92% blok semester punya rekap kehadiran
    if (rand() < 0.92) {
      attData.push({
        studentId: b.studentId,
        classLevel: b.level,
        semester: b.semester,
        academicYear: ta(b.yearStart),
        sick: randInt(0, 4),
        permit: randInt(0, 3),
        absent: rand() < 0.75 ? 0 : randInt(1, 2),
      })
    }
  }
  for (let i = 0; i < gradeData.length; i += 800) {
    await db.gradeRecord.createMany({ data: gradeData.slice(i, i + 800) })
  }
  await db.semesterAttendance.createMany({ data: attData })
  console.log(`  ✓ ${gradeData.length} nilai buku induk · ${attData.length} rekap kehadiran (${blocks.length} blok semester)`)

  /* attendance harian — 10 hari sekolah terakhir; hari ini hanya 4A & 4B terisi */
  const days = lastSchoolDays(10)
  const today = days[days.length - 1]
  const attDaily: { studentId: number; date: string; status: string }[] = []
  for (const day of days) {
    const fillToday = day === today ? ['4A', '4B'] : null
    for (const s of studentRows) {
      if (fillToday && !fillToday.includes(s.class)) continue
      const r = rand()
      const status = r < 0.92 ? 'hadir' : r < 0.95 ? 'sakit' : r < 0.975 ? 'izin' : 'alpha'
      attDaily.push({ studentId: s.id, date: day, status })
    }
  }
  await db.attendance.createMany({ data: attDaily })
  console.log(`  ✓ ${attDaily.length} absensi harian (${days.length} hari)`)

  /* finance — last ~4 months */
  const year = new Date().getFullYear()
  const finance = [
    { type: 'income', description: 'SPP Bulan Agustus (46 siswa)', category: 'SPP', amount: 13_800_000, date: `${year}-08-15` },
    { type: 'income', description: 'Dana BOS Triwulan 3', category: 'Dana BOS', amount: 25_000_000, date: `${year}-08-10` },
    { type: 'expense', description: 'Gaji Guru Bulan Agustus', category: 'Gaji', amount: 18_000_000, date: `${year}-08-25` },
    { type: 'expense', description: 'Belanja ATK kantor', category: 'ATK', amount: 750_000, date: `${year}-08-20` },
    { type: 'income', description: 'SPP Bulan September (44 siswa)', category: 'SPP', amount: 13_200_000, date: `${year}-09-15` },
    { type: 'income', description: 'Iuran Komite Sekolah', category: 'Komite', amount: 3_200_000, date: `${year}-09-05` },
    { type: 'expense', description: 'Pemeliharaan AC Ruang Kelas', category: 'Pemeliharaan', amount: 1_200_000, date: `${year}-09-18` },
    { type: 'expense', description: 'Gaji Guru Bulan September', category: 'Gaji', amount: 18_000_000, date: `${year}-09-25` },
    { type: 'expense', description: 'Kegiatan Pramuka semester ini', category: 'Kegiatan', amount: 500_000, date: `${year}-10-05` },
    { type: 'income', description: 'Dana BOS Triwulan 4', category: 'Dana BOS', amount: 25_000_000, date: `${year}-10-10` },
    { type: 'income', description: 'SPP Bulan Oktober (45 siswa)', category: 'SPP', amount: 13_500_000, date: `${year}-10-15` },
    { type: 'expense', description: 'Gaji Guru Bulan Oktober', category: 'Gaji', amount: 18_000_000, date: `${year}-10-25` },
    { type: 'expense', description: 'Beli bola & perlengkapan olahraga', category: 'Sarana', amount: 950_000, date: `${year}-11-03` },
    { type: 'income', description: 'SPP Bulan November (43 siswa)', category: 'SPP', amount: 12_900_000, date: `${year}-11-12` },
  ]
  await db.financeTransaction.createMany({ data: finance })
  console.log(`  ✓ ${finance.length} finance transactions`)

  /* savings — 12 students, 2–4 transactions each */
  const savStudents = studentRows.filter((_, i) => i % 4 === 0).slice(0, 12)
  const savData: { studentId: number; type: string; amount: number; note: string; date: string }[] = []
  let savId = 0
  for (const s of savStudents) {
    const n = randInt(2, 4)
    for (let i = 0; i < n; i++) {
      const isSetor = rand() < 0.75
      savData.push({
        studentId: s.id,
        type: isSetor ? 'setor' : 'tarik',
        amount: isSetor ? pick([25_000, 50_000, 100_000, 150_000, 200_000]) : pick([25_000, 50_000, 75_000]),
        note: isSetor ? pick(['Tabungan mingguan', 'Tabungan bulanan', 'Pemberian orang tua', 'Uang lebaran']) : pick(['Beli buku', 'Beli alat tulis', 'Fotokopi', 'Beli jajanan']),
        date: lastSchoolDays(randInt(3, 12))[randInt(0, 2)] ?? today,
      })
    }
    savId++
  }
  await db.savingsTransaction.createMany({ data: savData })
  console.log(`  ✓ ${savData.length} savings transactions (${savId} siswa)`)

  /* library */
  const books = [
    { code: 'BK-001', title: 'Matematika Kelas 6', author: 'Kemendikbud', category: 'Pelajaran', isbn: '978-602-434-001-1', copies: 30 },
    { code: 'BK-002', title: 'IPA Terpadu Kelas 6', author: 'Kemendikbud', category: 'Pelajaran', isbn: '978-602-434-002-8', copies: 25 },
    { code: 'BK-003', title: 'Bahasa Indonesia Kelas 6', author: 'Kemendikbud', category: 'Pelajaran', isbn: '978-602-434-003-5', copies: 25 },
    { code: 'BK-004', title: 'Laskar Pelangi', author: 'Andrea Hirata', category: 'Cerita Anak', isbn: '978-979-3062-79-2', copies: 8 },
    { code: 'BK-005', title: 'Si Kancil dan Buaya', author: 'Ceri Sinisuka', category: 'Cerita Anak', isbn: '978-602-1234-01-2', copies: 12 },
    { code: 'BK-006', title: 'Dongeng Anak Nusantara', author: 'Tim Tiga Ananda', category: 'Cerita Anak', isbn: '978-602-1234-02-9', copies: 10 },
    { code: 'BK-007', title: 'Kamus Besar Bahasa Indonesia', author: 'Badan Bahasa', category: 'Pengetahuan Umum', isbn: '978-602-434-100-1', copies: 5 },
    { code: 'BK-008', title: 'Atlas Indonesia dan Dunia', author: 'Erytran', category: 'Pengetahuan Umum', isbn: '978-602-1234-03-6', copies: 6 },
    { code: 'BK-009', title: 'Ensiklopedia Sains untuk Anak', author: 'Nadia Kusuma', category: 'Pengetahuan Umum', isbn: '978-602-1234-04-3', copies: 7 },
    { code: 'BK-010', title: 'Bobo Edisi Khusus', author: 'PT Mitra Niaga', category: 'Keterampilan dan Hiburan', isbn: '0853-3250', copies: 15 },
    { code: 'BK-011', title: 'Kisah 25 Nabi dan Rasul', author: 'Tim Mizan Kids', category: 'Pengetahuan Umum', isbn: '978-602-1234-05-0', copies: 9 },
    { code: 'BK-012', title: 'Panduan Pramuka Siaga', author: 'Kwarnas', category: 'Pengetahuan Umum', isbn: '978-602-1234-06-7', copies: 11 },
  ]
  const bookRows = await Promise.all(books.map((b) => db.book.create({ data: b })))
  console.log(`  ✓ ${bookRows.length} books`)

  /* loans: 2 returned, 3 active (1 overdue) */
  const loanDays = lastSchoolDays(20)
  const loanDefs: { bookIdx: number; studentIdx: number; borrowIdx: number; dueDays: number; returned: boolean }[] = [
    { bookIdx: 3, studentIdx: 5, borrowIdx: 10, dueDays: 14, returned: true },
    { bookIdx: 4, studentIdx: 12, borrowIdx: 9, dueDays: 14, returned: true },
    { bookIdx: 3, studentIdx: 2, borrowIdx: 8, dueDays: 14, returned: false },
    { bookIdx: 6, studentIdx: 20, borrowIdx: 6, dueDays: 14, returned: false },
    { bookIdx: 9, studentIdx: 30, borrowIdx: 4, dueDays: 7, returned: false }, // overdue
  ]
  for (const l of loanDefs) {
    const borrow = loanDays[l.borrowIdx] ?? today
    const due = new Date(borrow)
    due.setDate(due.getDate() + l.dueDays)
    const ret = l.returned ? new Date(borrow) : null
    if (ret) ret.setDate(ret.getDate() + randInt(3, 12))
    await db.bookLoan.create({
      data: {
        bookId: bookRows[l.bookIdx].id,
        studentId: studentRows[l.studentIdx].id,
        borrowDate: borrow,
        dueDate: toISO(due),
        returnDate: ret ? toISO(ret) : null,
        status: l.returned ? 'kembali' : 'dipinjam',
      },
    })
  }
  console.log('  ✓ 5 book loans')

  /* inventory */
  const inventory = [
    { name: 'Laptop ASUS X441U', category: 'Elektronik', condition: 'Baik', quantity: 15, room: 'Ruang Guru' },
    { name: 'Proyektor Epson EB-X500', category: 'Elektronik', condition: 'Baik', quantity: 3, room: 'Aula' },
    { name: 'Meja Siswa', category: 'Mebeler', condition: 'Baik', quantity: 60, room: 'Kelas 1A-6B' },
    { name: 'Kursi Siswa', category: 'Mebeler', condition: 'Baik', quantity: 60, room: 'Kelas 1A-6B' },
    { name: 'Printer HP LaserJet', category: 'Elektronik', condition: 'Rusak Ringan', quantity: 2, room: 'Ruang TU' },
    { name: 'Lemari Arsip', category: 'Mebeler', condition: 'Baik', quantity: 8, room: 'Ruang TU' },
    { name: 'Bola Sepak', category: 'Olahraga', condition: 'Baik', quantity: 5, room: 'Gudang Olahraga' },
    { name: 'Mikroskop', category: 'Laboratorium', condition: 'Rusak Ringan', quantity: 3, room: 'Lab IPA' },
    { name: 'Papan Tulis Digital', category: 'Elektronik', condition: 'Baik', quantity: 2, room: 'Kelas 5A-5B' },
    { name: 'Gitar', category: 'Lainnya', condition: 'Baik', quantity: 4, room: 'Ruang Musik' },
    { name: 'AC 1.5 PK', category: 'Elektronik', condition: 'Rusak Berat', quantity: 6, room: 'Ruang Kelas' },
    { name: 'Spidol Whiteboard (box)', category: 'Alat Tulis', condition: 'Baik', quantity: 30, room: 'Gudang' },
  ]
  await db.inventoryItem.createMany({ data: inventory })
  console.log(`  ✓ ${inventory.length} inventory items`)

  /* letters */
  const letterNum = (n: number) => `421.2/${String(n).padStart(3, '0')}/SDN3-2025`
  const letters = [
    { number: letterNum(101), title: 'Surat Keterangan Aktif Belajar', type: 'keterangan', recipient: 'Yth. Bpk. Kepala Dinas Sosial Kota Bandung', content: 'Yang bertanda tangan di bawah ini, Kepala SDN 3 Bandung, menerangkan bahwa siswa tersebut di bawah ini adalah siswa aktif pada sekolah kami:\n\nNama\t: Ahmad Faizal\nNIS\t: 2020001\nKelas\t: 6A\n\nSurat keterangan ini dibuat untuk keperluan pengajuan Program Keluarga Harapan (PKH).\n\nDemikian surat keterangan ini dibuat agar dapat dipergunakan sebagaimana mestinya.', status: 'sudah_tandatangan', date: `${year}-10-06` },
    { number: letterNum(102), title: 'Surat Pemberitahuan Rapat Wali Murid', type: 'pemberitahuan', recipient: 'Yth. Bapak/Ibu Wali Murid Kelas 6', content: 'Dengan hormat,\n\nSehubungan dengan persiapan ujian akhir semester, kami mengundang Bapak/Ibu wali murid kelas 6 untuk menghadiri rapat koordinasi yang akan dilaksanakan pada:\n\nHari/Tanggal\t: Jumat, 21 November 2025\nWaktu\t\t: 09.00 WIB - selesai\nTempat\t\t: Aula SDN 3 Bandung\n\nMengingat pentingnya acara ini, kami mengharapkan kehadiran Bapak/Ibu.', status: 'siap_cetak', date: `${year}-11-10` },
    { number: letterNum(103), title: 'Surat Izin Kegiatan Pramuka di luar Sekolah', type: 'izin', recipient: 'Yth. Pengurus Kwarran Kec. Coblong', content: 'Dengan ini kami mengajukan izin kegiatan perkemahan Pramuka Siaga yang akan dilaksanakan di Bumi Perkemahan Ruthpa, pada tanggal 29-30 November 2025, diikuti oleh 24 siswa dan 4 pendamping.', status: 'draft', date: `${year}-11-14` },
    { number: letterNum(104), title: 'Undangan Hari Anak Nasional', type: 'undangan', recipient: 'Yth. Bapak/Ibu Wali Murid SDN 3 Bandung', content: 'Dalam rangka memperingati Hari Anak Nasional, sekolah akan menyelenggarakan lomba cerdas cermat, mewarnai, dan tari tradisional pada hari Jumat, 28 November 2025 pukul 08.00 WIB di halaman sekolah.', status: 'draft', date: `${year}-11-17` },
    { number: letterNum(105), title: 'Surat Rekomendasi Ekstrakurikuler', type: 'rekomendasi', recipient: 'Yth. Ketua Panitia Festival Sains Pelajar', content: 'Kami merekomendasikan siswa berikut untuk mengikuti Festival Sains Pelajar tingkat kota:\n\nNama\t: Eka Saputra\nKelas\t: 6A\n\nSiswa tersebut memiliki kemampuan sains yang baik dan aktif mengikuti kegiatan ilmiah di sekolah.', status: 'siap_cetak', date: `${year}-11-18` },
  ]
  await db.letter.createMany({ data: letters })
  console.log(`  ✓ ${letters.length} letters`)

  /* announcements */
  const now = new Date()
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000)
  const announcements = [
    { title: 'Jadwal Ujian Akhir Semester 1', content: 'UAS Semester 1 tahun ajaran 2025/2026 akan dilaksanakan tanggal 8-12 Desember 2025. Kisaran materi sudah dibagikan oleh wali kelas masing-masing. Mohon mendampingi anak belajar di rumah ya, Bapak/Ibu.', priority: 'penting', author: 'Wakil Kepala Sekolah', date: daysAgo(1), pinned: true },
    { title: 'Libur Nasional', content: 'Sekolah diliburkan pada tanggal 25 November 2025 dalam rangka peringatan hari besar nasional. Kegiatan belajar kembali normal pada hari berikutnya.', priority: 'penting', author: 'Kepala Sekolah', date: daysAgo(3), pinned: false },
    { title: 'Pendaftaran Ekstrakurikuler Semester Genap', content: 'Pendaftaran ekstrakurikuler dibuka mulai minggu ini hingga akhir bulan. Pilihan: Pramuka, Basket, Voli, Menari, Paduan Suara, dan Robotik. Hubungi Pak Fajar untuk pendaftaran.', priority: 'normal', author: 'Pak Fajar Nugroho', date: daysAgo(6), pinned: false },
    { title: 'Rapat Wali Murid Kelas 6', content: 'Rapat koordinasi persiapan UAS dan ujian sekolah untuk wali murid kelas 6 akan dilaksanakan Jumat, 21 November 2025 pukul 09.00 WIB di Aula. Diharapkan kehadiran Bapak/Ibu.', priority: 'normal', author: 'Bu Sari Rahayu', date: daysAgo(8), pinned: false },
    { title: 'Pengambilan Rapor Semester 1', content: 'Pengambilan rapor semester 1 dijadwalkan pada 19 Desember 2025. Wali murid dimohon hadir sesuai jadwal kelas masing-masing yang akan diumumkan kembali.', priority: 'info', author: 'Tata Usaha', date: daysAgo(12), pinned: false },
  ]
  await db.announcement.createMany({ data: announcements })
  console.log(`  ✓ ${announcements.length} announcements`)

  /* ppdb */
  const ppdb = [
    { regNumber: 'PPDB-2026-001', fullName: 'Aisyah Putri Ramadhani', nisn: '0056234501', birthPlace: 'Bandung', birthDate: '2019-03-12', gender: 'P', previousSchool: 'TK Al-Hikmah', address: 'Jl. Mawar No. 15, Bandung', parentName: 'Ibu Siti Aminah', parentPhone: '081234567801', testScore: '82', notes: 'Anak rajin dan berprestasi', status: 'Diterima', registeredAt: `${year}-11-02` },
    { regNumber: 'PPDB-2026-002', fullName: 'Bima Aditya Pratama', nisn: '0056234502', birthPlace: 'Cimahi', birthDate: '2019-07-22', gender: 'L', previousSchool: 'TK Pelangi', address: 'Jl. Kenanga No. 8, Cimahi', parentName: 'Bpk. Aditya Nugraha', parentPhone: '081234567802', testScore: '78', notes: 'Perlu bimbingan membaca', status: 'Diterima', registeredAt: `${year}-11-03` },
    { regNumber: 'PPDB-2026-003', fullName: 'Cinta Amelia', nisn: '0056234503', birthPlace: 'Bandung', birthDate: '2019-01-30', gender: 'P', previousSchool: 'TK Melati', address: 'Jl. Melati No. 22, Bandung', parentName: 'Ibu Rina Amelia', parentPhone: '081234567803', testScore: '75', notes: '', status: 'Menunggu', registeredAt: `${year}-11-05` },
    { regNumber: 'PPDB-2026-004', fullName: 'Dafa Hidayat', nisn: '0056234504', birthPlace: 'Bandung', birthDate: '2019-09-05', gender: 'L', previousSchool: 'TK Teratai', address: 'Jl. Teratai No. 4, Bandung', parentName: 'Bpk. Hidayatullah', parentPhone: '081234567804', testScore: '69', notes: 'Tes lanjutan pekan depan', status: 'Menunggu', registeredAt: `${year}-11-08` },
    { regNumber: 'PPDB-2026-005', fullName: 'Elsa Nurfadilah', nisn: '0056234505', birthPlace: 'Garut', birthDate: '2019-11-11', gender: 'P', previousSchool: 'TK Bina Bangsa', address: 'Jl. Anggrek No. 17, Bandung', parentName: 'Ibu Nurbaya', parentPhone: '081234567805', testScore: '88', notes: 'Rekomendasi TK', status: 'Diterima', registeredAt: `${year}-11-10` },
    { regNumber: 'PPDB-2026-006', fullName: 'Fariz Abdurrahman', nisn: '0056234506', birthPlace: 'Bandung', birthDate: '2019-04-19', gender: 'L', previousSchool: '', address: 'Jl. Dahlia No. 9, Bandung', parentName: 'Bpk. Abdurrahman', parentPhone: '081234567806', testScore: '', notes: 'Berkas belum lengkap (akta lahir)', status: 'Ditolak', registeredAt: `${year}-11-12` },
  ]
  await db.ppdbApplicant.createMany({ data: ppdb })
  console.log(`  ✓ ${ppdb.length} ppdb applicants`)

  console.log('🌱 Seed selesai!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
