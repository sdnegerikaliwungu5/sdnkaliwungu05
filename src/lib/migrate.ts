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
  ]
  for (const sql of ddl) {
    try {
      await db.$executeRawUnsafe(sql)
    } catch (e) {
      if (!String(e).includes('duplicate column')) throw e
    }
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
