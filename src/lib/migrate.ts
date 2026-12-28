import { db } from '@/lib/db'

/**
 * Migrasi otomatis mapel/TP per kelas (aman dijalankan berulang).
 * Hanya menambah tabel/kolom, lalu SEKALI menyalin TP lama ke tiap rombel
 * dan memindahkan nilai siswa ke salinan TP di rombelnya.
 */
export async function migrateClassSubjects() {
  const ddl = [
    'ALTER TABLE "Subject" ADD COLUMN "levels" TEXT',
    'ALTER TABLE "LearningObjective" ADD COLUMN "classId" INTEGER',
    'CREATE TABLE IF NOT EXISTS "ClassSubject" ("classId" INTEGER NOT NULL, "subjectId" INTEGER NOT NULL, "active" BOOLEAN NOT NULL, PRIMARY KEY ("classId", "subjectId"), FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE)',
    'ALTER TABLE "School" ADD COLUMN "ppdbYear" TEXT',
    'ALTER TABLE "PpdbApplicant" ADD COLUMN "academicYear" TEXT',
    // pendaftar lama: tahun diambil dari nomor pendaftaran (PPDB-2027-001 → 2027/2028)
    `UPDATE "PpdbApplicant" SET "academicYear" = substr("regNumber", 6, 4) || '/' || (substr("regNumber", 6, 4) + 1) WHERE "academicYear" IS NULL AND "regNumber" GLOB 'PPDB-[0-9][0-9][0-9][0-9]-*'`,
    'ALTER TABLE "School" ADD COLUMN "letterFormat" TEXT',
    'ALTER TABLE "School" ADD COLUMN "letterDigits" INTEGER NOT NULL DEFAULT 3',
    'ALTER TABLE "School" ADD COLUMN "letterStart" INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE "School" ADD COLUMN "letterStartYear" INTEGER',
    'ALTER TABLE "Classroom" ADD COLUMN "subjectOrder" TEXT',
    'ALTER TABLE "Letter" ADD COLUMN "sequence" INTEGER',
    'ALTER TABLE "Letter" ADD COLUMN "numberTemplate" TEXT',
    // nomor boleh sama antar tahun (urutan mulai dari 1 lagi)
    'DROP INDEX IF EXISTS "Letter_number_key"',
    'ALTER TABLE "LearningObjective" ADD COLUMN "period" TEXT',
    'CREATE TABLE IF NOT EXISTS "ArsipNilai" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "academicYear" TEXT NOT NULL, "semester" TEXT NOT NULL, "classId" INTEGER NOT NULL, "className" TEXT NOT NULL, "classLevel" INTEGER NOT NULL, "subjectName" TEXT NOT NULL, "order" INTEGER NOT NULL DEFAULT 0, "tps" TEXT NOT NULL, "rows" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE UNIQUE INDEX IF NOT EXISTS "ArsipNilai_academicYear_semester_classId_subjectName_key" ON "ArsipNilai" ("academicYear", "semester", "classId", "subjectName")',
    'CREATE TABLE IF NOT EXISTS "Jadwal" ("id" TEXT NOT NULL PRIMARY KEY, "academicYear" TEXT NOT NULL, "semester" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "rev" INTEGER NOT NULL DEFAULT 1, "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE TABLE IF NOT EXISTS "_Migrasi" ("id" TEXT NOT NULL PRIMARY KEY)',
    // peminjaman lewat scan QR: nomor eksemplar, dan satu eksemplar hanya bisa dipinjam sekali
    'ALTER TABLE "BookLoan" ADD COLUMN "copyNo" INTEGER',
    `CREATE UNIQUE INDEX IF NOT EXISTS "BookLoan_eksemplar_dipinjam" ON "BookLoan" ("bookId", "copyNo") WHERE "status" = 'dipinjam' AND "copyNo" IS NOT NULL`,
    // peminjam umum + buku kunjungan
    'ALTER TABLE "BookLoan" ADD COLUMN "borrowerName" TEXT',
    'CREATE TABLE IF NOT EXISTS "LibraryVisit" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "date" TEXT NOT NULL, "time" TEXT NOT NULL, "kind" TEXT NOT NULL, "name" TEXT NOT NULL, "detail" TEXT, "count" INTEGER NOT NULL DEFAULT 1, "purpose" TEXT, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE INDEX IF NOT EXISTS "LibraryVisit_date_idx" ON "LibraryVisit" ("date")',
    'ALTER TABLE "Book" ADD COLUMN "description" TEXT',
    'ALTER TABLE "School" ADD COLUMN "description" TEXT',
    'ALTER TABLE "School" ADD COLUMN "contacts" TEXT',
    'ALTER TABLE "School" ADD COLUMN "vision" TEXT',
    'ALTER TABLE "School" ADD COLUMN "mission" TEXT',
    // sampul buku
    'ALTER TABLE "Book" ADD COLUMN "coverVersion" INTEGER NOT NULL DEFAULT 0',
    'CREATE TABLE IF NOT EXISTS "BookCover" ("bookId" INTEGER NOT NULL PRIMARY KEY, "data" TEXT NOT NULL, CONSTRAINT "BookCover_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE CASCADE ON UPDATE CASCADE)',
    // kategori buku disederhanakan menjadi lima
    `UPDATE "Book" SET "category" = 'Cerita Anak' WHERE "category" = 'Fiksi'`,
    `UPDATE "Book" SET "category" = 'Keterampilan dan Hiburan' WHERE "category" = 'Majalah'`,
    `UPDATE "Book" SET "category" = 'Pengetahuan Umum' WHERE "category" NOT IN ('Agama', 'Pelajaran', 'Pengetahuan Umum', 'Cerita Anak', 'Keterampilan dan Hiburan')`,
    // arsip kunjungan
    'ALTER TABLE "LibraryVisit" ADD COLUMN "archivedYear" TEXT',
    'ALTER TABLE "School" ADD COLUMN "visitsArchivedAt" TEXT',
    // rapor: tanggal cetak, kokurikuler, ekstrakurikuler
    'ALTER TABLE "RaporConfig" ADD COLUMN "raporDate" TEXT',
    'CREATE TABLE IF NOT EXISTS "KokurikulerKegiatan" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "classId" INTEGER NOT NULL, "academicYear" TEXT NOT NULL, "semester" TEXT NOT NULL, "name" TEXT NOT NULL, "dimensions" TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS "KokurikulerCapaian" ("kegiatanId" INTEGER NOT NULL, "studentId" INTEGER NOT NULL, "dimension" TEXT NOT NULL, "level" INTEGER NOT NULL, PRIMARY KEY ("kegiatanId", "studentId", "dimension"))',
    'CREATE TABLE IF NOT EXISTS "RaporKokurikuler" ("studentId" INTEGER NOT NULL, "academicYear" TEXT NOT NULL, "semester" TEXT NOT NULL, "deskripsi" TEXT NOT NULL, PRIMARY KEY ("studentId", "academicYear", "semester"))',
    'CREATE TABLE IF NOT EXISTS "Ekskul" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "name" TEXT NOT NULL)',
    'CREATE UNIQUE INDEX IF NOT EXISTS "Ekskul_name_key" ON "Ekskul" ("name")',
    'CREATE TABLE IF NOT EXISTS "EkskulNilai" ("studentId" INTEGER NOT NULL, "ekskulId" INTEGER NOT NULL, "academicYear" TEXT NOT NULL, "semester" TEXT NOT NULL, "keterangan" TEXT NOT NULL, PRIMARY KEY ("studentId", "ekskulId", "academicYear", "semester"))',
    'CREATE TABLE IF NOT EXISTS "EkskulKelas" ("ekskulId" INTEGER NOT NULL, "classId" INTEGER NOT NULL, PRIMARY KEY ("ekskulId", "classId"))',
  ]
  for (const sql of ddl) {
    try {
      await db.$executeRawUnsafe(sql)
    } catch (e) {
      if (!String(e).includes('duplicate column')) throw e
    }
  }

  // sekali saja: ekskul yang sudah ada tetap tampil di semua rombel seperti sebelumnya
  const linked = await db.$queryRawUnsafe<unknown[]>(`SELECT "id" FROM "_Migrasi" WHERE "id" = 'ekskul-per-kelas'`)
  if (!linked.length) {
    await db.$transaction([
      db.$executeRawUnsafe(`INSERT INTO "_Migrasi" ("id") VALUES ('ekskul-per-kelas')`),
      db.$executeRawUnsafe(`INSERT OR IGNORE INTO "EkskulKelas" ("ekskulId", "classId") SELECT e."id", c."id" FROM "Ekskul" e, "Classroom" c`),
    ])
  }

  const done = await db.$queryRawUnsafe<unknown[]>(`SELECT "id" FROM "_Migrasi" WHERE "id" = 'tp-per-kelas'`)
  if (done.length) return

  if (!(await db.classroom.count())) return // tunggu sampai ada rombel

  await db.$transaction(
    async (tx) => {
      // penanda unik: instance lain yang berjalan bersamaan akan gagal & dibatalkan
      await tx.$executeRawUnsafe(`INSERT INTO "_Migrasi" ("id") VALUES ('tp-per-kelas')`)
      const rooms = await tx.classroom.findMany({ select: { id: true } })
      const old = await tx.learningObjective.findMany({ where: { classId: null } })
      for (const tp of old) {
        for (const room of rooms) {
          const copy = await tx.learningObjective.create({
            data: { subjectId: tp.subjectId, classId: room.id, title: tp.title, order: tp.order },
          })
          await tx.tpScore.updateMany({
            where: { tpId: tp.id, student: { classId: room.id } },
            data: { tpId: copy.id },
          })
        }
      }
    },
    { maxWait: 10_000, timeout: 60_000 }
  )
}

/**
 * Penanda unik dari mode pengunjung offline. Dijalankan setelah migratePublicBorrower
 * karena migrasi itu menyalin ulang tabel BookLoan.
 */
export async function migrateOfflineSync() {
  for (const table of ['BookLoan', 'LibraryVisit']) {
    try {
      await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "clientId" TEXT`)
    } catch (e) {
      if (!String(e).includes('duplicate column')) throw e
    }
    await db.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "${table}_clientId_key" ON "${table}" ("clientId")`)
  }
}

/**
 * NIP guru menjadi opsional. Kolomnya saja yang diganti, tabel Teacher TIDAK dibuat ulang:
 * menghapus tabel akan mengosongkan wali kelas di Classroom (foreign key SET NULL).
 */
export async function migrateOptionalNip() {
  const cols = await db.$queryRawUnsafe<{ name: string; notnull: number | bigint | boolean }[]>(`PRAGMA table_info("Teacher")`)
  if (!Number(cols.find((c) => c.name === 'nip')?.notnull)) return

  await db.$transaction(
    async (tx) => {
      for (const sql of [
        'DROP INDEX IF EXISTS "Teacher_nip_key"',
        'ALTER TABLE "Teacher" RENAME COLUMN "nip" TO "nip_lama"',
        'ALTER TABLE "Teacher" ADD COLUMN "nip" TEXT',
        'UPDATE "Teacher" SET "nip" = "nip_lama"',
        'ALTER TABLE "Teacher" DROP COLUMN "nip_lama"',
        'CREATE UNIQUE INDEX "Teacher_nip_key" ON "Teacher" ("nip")',
      ]) await tx.$executeRawUnsafe(sql)
    },
    { maxWait: 10_000, timeout: 60_000 }
  )
}

/**
 * BookLoan.studentId menjadi opsional (peminjam umum). SQLite tidak bisa mengubah kolom ber-foreign-key,
 * jadi tabel disalin ulang. Aman karena tidak ada tabel lain yang merujuk ke BookLoan.
 */
export async function migratePublicBorrower() {
  const cols = await db.$queryRawUnsafe<{ name: string; notnull: number | bigint | boolean }[]>(`PRAGMA table_info("BookLoan")`)
  if (!Number(cols.find((c) => c.name === 'studentId')?.notnull)) return

  const columns = '"id", "bookId", "studentId", "borrowDate", "dueDate", "returnDate", "status", "createdAt", "copyNo", "borrowerName"'
  await db.$transaction(
    async (tx) => {
      for (const sql of [
        `CREATE TABLE "BookLoan_baru" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "bookId" INTEGER NOT NULL, "studentId" INTEGER, "borrowDate" TEXT NOT NULL, "dueDate" TEXT NOT NULL, "returnDate" TEXT, "status" TEXT NOT NULL DEFAULT 'dipinjam', "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "copyNo" INTEGER, "borrowerName" TEXT, CONSTRAINT "BookLoan_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE RESTRICT ON UPDATE CASCADE, CONSTRAINT "BookLoan_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE)`,
        `INSERT INTO "BookLoan_baru" (${columns}) SELECT ${columns} FROM "BookLoan"`,
        `DROP TABLE "BookLoan"`,
        `ALTER TABLE "BookLoan_baru" RENAME TO "BookLoan"`,
        `CREATE INDEX "BookLoan_status_idx" ON "BookLoan" ("status")`,
        `CREATE UNIQUE INDEX "BookLoan_eksemplar_dipinjam" ON "BookLoan" ("bookId", "copyNo") WHERE "status" = 'dipinjam' AND "copyNo" IS NOT NULL`,
      ]) await tx.$executeRawUnsafe(sql)
    },
    { maxWait: 10_000, timeout: 60_000 }
  )
}
