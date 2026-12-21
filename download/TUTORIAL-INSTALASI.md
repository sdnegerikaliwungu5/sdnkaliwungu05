# Panduan Instalasi & Deploy Lahseko

Panduan langkah demi langkah: menjalankan **Lahseko** di komputer Anda, mengunggahnya ke GitHub, lalu men-deploy-nya ke **Vercel** (gratis) dengan database *spreadsheet-friendly* (SQLite lokal / Turso di cloud + backup-restore lewat file Excel).

---

## Daftar Isi

1. [Persyaratan](#1-persyaratan)
2. [Instalasi di Komputer Lokal](#2-instalasi-di-komputer-lokal)
3. [Akun Demo](#3-akun-demo)
4. [Push ke GitHub](#4-push-ke-github)
5. [Deploy ke Vercel](#5-deploy-ke-vercel)
6. [Database Cloud dengan Turso (Gratis)](#6-database-cloud-dengan-turso-gratis)
7. [Backup & Pindah Data dengan Spreadsheet (Excel)](#7-backup--pindah-data-dengan-spreadsheet-excel)
8. [Pemecahan Masalah](#8-pemecahan-masalah)

---

## 1. Persyaratan

| Perangkat / Akun | Keterangan |
|---|---|
| Node.js 20+ **atau** Bun 1.1+ | [nodejs.org](https://nodejs.org) atau [bun.sh](https://bun.sh) |
| Git | [git-scm.com](https://git-scm.com) |
| Akun GitHub (gratis) | [github.com](https://github.com) |
| Akun Vercel (gratis) | [vercel.com](https://vercel.com) — login bisa pakai akun GitHub |
| Akun Turso (gratis) | [turso.tech](https://turso.tech) — untuk database saat deploy |

> Semua langkah di panduan ini memakai **Bun** karena ringan dan cepat. Jika memakai Node.js, ganti `bun run` → `npm run`, dan `bun prisma/seed.ts` → `npx tsx prisma/seed.ts`.

---

## 2. Instalasi di Komputer Lokal

### 2.1 Ambil kode sumber

Jika file masih berbentuk ZIP, ekstrak dulu. Atau jika sudah ada di GitHub:

```bash
git clone https://github.com/USERNAME/lahseko.git
cd lahseko
```

### 2.2 Install dependensi

```bash
bun install
```

### 2.3 Siapkan file `.env`

Buat file bernama `.env` di root proyek (sejajar dengan `package.json`), isinya:

```env
DATABASE_URL=file:./db/custom.db
```

> File database SQLite akan otomatis dibuat di folder `db/` saat langkah berikutnya.

### 2.4 Buat struktur database

```bash
bun run db:push
```

Perintah ini membuat semua tabel sesuai skema Prisma (`prisma/schema.prisma`).

### 2.5 Isi data contoh (opsional tapi disarankan)

```bash
bun prisma/seed.ts
```

Perintah ini mengisi sekolah dengan data contoh: 1 profil sekolah, 2 akun, guru, 6 kelas, ±60 siswa lengkap dengan nilai, absensi, tabungan, buku perpustakaan, dan pengumuman — cocok untuk mencoba semua fitur.

### 2.6 Jalankan aplikasi

```bash
bun run dev
```

Buka browser ke **http://localhost:3000** — halaman beranda Lahseko akan tampil. Klik **Masuk** untuk login.

---

## 3. Akun Demo

Setelah seed (langkah 2.5), tersedia 2 akun siap pakai:

| Peran | Email | Password | Akses |
|---|---|---|---|
| Guru | `sari@sdn3bandung.sch.id` | `lahseko123` | Dashboard, Buku Induk, Absensi, Nilai, Rapor, Pengumuman |
| Admin / Operator | `admin@sdn3bandung.sch.id` | `admin123` | Semua modul (termasuk Keuangan, Surat, Inventaris, Pengaturan, Akun) |

> **Penting untuk versi produksi:** ganti password & email akun lewat menu **Pengaturan → Akun** setelah sekolah mulai memakai aplikasi secara nyata. Akun demo di halaman login hanya untuk perkenalan.

---

## 4. Push ke GitHub

1. Buat repository baru di GitHub (misal bernama `lahseko`, **tanpa** README bawaan).

2. Dari folder proyek, jalankan:

```bash
git init
git add .
git commit -m "Lahseko — versi semi-final"
git branch -M main
git remote add origin https://github.com/USERNAME/lahseko.git
git push -u origin main
```

> Jika diminta login, gunakan **Personal Access Token** GitHub (Settings → Developer settings → Personal access tokens) sebagai password, atau login lewat GitHub CLI (`gh auth login`).

---

## 5. Deploy ke Vercel

### 5.1 Buat project baru

1. Buka [vercel.com](https://vercel.com) → **Add New → Project**.
2. Pilih repository `lahseko` dari daftar (tekan **Import**).
3. Vercel otomatis mengenali Next.js — biari pengaturan Build & Output apa adanya.
4. **Jangan tekan Deploy dulu** — buka **Environment Variables** dan isi (lihat langkah 6):

   | Nama | Nilai |
   |---|---|
   | `DATABASE_URL` | `libsql://…` (dari Turso, langkah 6.3) |
   | `DATABASE_AUTH_TOKEN` | token Turso (langkah 6.4) |

5. Tekan **Deploy** dan tunggu ±2 menit sampai status **Ready**.

Setiap kali Anda `git push` ke branch `main`, Vercel otomatis memperbarui situs.

### 5.2 Kenapa perlu database cloud?

Vercel menjalankan aplikasi di server *serverless* — file SQLite biasa **tidak tersimpan permanen** di sana (data hilang saat redeploy). Karena itu gunakan **Turso**: layanan database SQLite di cloud, gratis untuk sekolah, dan sudah didukung langsung oleh Lahseko.

---

## 6. Database Cloud dengan Turso (Gratis)

### 6.1 Install Turso CLI

- **macOS / Linux:**

```bash
curl -sSfL https://get.tur.so/install.sh | bash
```

- **Windows:** pakai WSL, atau unduh dari [turso.tech/download](https://turso.tech/download).

### 6.2 Buat database

```bash
turso auth signup        # sekali saja
turso db create lahseko  # tunggu ±10 detik
```

### 6.3 Ambil alamat database

```bash
turso db show lahseko --url
```

Contoh hasil: `libsql://lahseko-USERNAME.turso.io` → ini nilai `DATABASE_URL`.

### 6.4 Buat token akses

```bash
turso db tokens create lahseko
```

Token panjang yang muncul → ini nilai `DATABASE_AUTH_TOKEN`.

### 6.5 Buat tabel di Turso

```bash
bunx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > schema.sql
turso db shell lahseko < schema.sql
```

### 6.6 (Opsional) Isi data contoh ke Turso

```bash
export DATABASE_URL="libsql://lahseko-USERNAME.turso.io"
export DATABASE_AUTH_TOKEN="TOKEN_ANDA"
bun prisma/seed.ts
```

### 6.7 Masukkan kredensial ke Vercel

Isi `DATABASE_URL` dan `DATABASE_AUTH_TOKEN` pada Environment Variables project Vercel (lihat langkah 5.1), lalu **Redeploy**.

Selesai — aplikasi berjalan online dengan database persisten. ✅

---

## 7. Backup & Pindah Data dengan Spreadsheet (Excel)

Lahseko memakai Excel/spreadsheet sebagai sarana **backup, restore, dan pindah data** — cocok untuk arsip sekolah:

| Data | Cara Export | Cara Import |
|---|---|---|
| Data siswa lengkap (Buku Induk) | Buku Induk → **Export** (Excel / PDF) | Buku Induk → **Import** → unduh template, isi, unggah |
| Daftar hadir bulanan | Absensi → Rekap Bulanan → **Ekspor Excel** (3 sheet: Bulanan, Persentase Bulanan, Persentase Semester) | Absensi → Import Daftar Hadir → unduh template (hari libur otomatis merah), isi H/S/I/A, unggah |
| Nilai (sumatif/ASTS/ASAS) | Nilai → **Export** | Nilai → **Import** |

Tips alur "pindah sekolah / pindah tahun":

1. Export semua data ke file Excel (langkah tabel di atas).
2. Simpan file Excel di Google Drive / komputer sekolah.
3. Saat perlu, import kembali ke database mana pun (lokal maupun Vercel+Turso).

> File **Template Daftar Hadir** otomatis menandai **hari libur dengan warna merah** beserta keterangannya (mis. *Kemerdekaan RI*), dan hari masuk per minggu bisa diatur di **Absensi → Pengaturan Hari** — guru tinggal mengisi kehadiran pada hari efektif saja.

---

## 8. Pemecahan Masalah

**Port 3000 sudah terpakai**
Tutup aplikasi lain yang memakai port 3000, atau jalankan dengan port lain: `bun run dev -- -p 3001`.

**Error `Prisma Client did not initialize yet` / tabel tidak ada**
Jalankan ulang:

```bash
bun run db:push
```

**`bun` tidak dikenal di Windows**
Gunakan Node.js: `npm install`, `npm run db:push`, `npx tsx prisma/seed.ts`, `npm run dev`.

**Data hilang setelah deploy di Vercel**
Anda belum memakai Turso — ulangi langkah 6, pastikan Environment Variables terisi lalu Redeploy.

**Lupa password admin (lokal)**
Reset database lalu seed ulang (hati-hati, semua data lokal terhapus):

```bash
rm db/custom.db
bun run db:push
bun prisma/seed.ts
```

**Import daftar hadir: nama siswa tidak cocok**
Nama di file harus sama dengan nama di Buku Induk (huruf besar/kecil tidak masalah). Spasi berlebih otomatis dipangkas. Alternatifnya gunakan kolom NIS bila tersedia.

---

*Lahseko — sistem manajemen sekolah dasar yang ramah guru. Selamat mencoba!* 🎒
