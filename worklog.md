# Lahseko ERP — Worklog

## Task ID 9 — Buku Induk (pengganti Data Siswa)
Agent: Main

Transformasi modul Data Siswa → **Buku Induk** sesuai spesifikasi lengkap (ringkasan, naik kelas/tahun pelajaran, data siswa + filter, siswa lulus, riwayat akademik & kehadiran, import Excel terpisah, export 3 format).

**Database (prisma/schema.prisma):**
- Student: +fatherName/motherName/guardianName, +graduateYear/nextSchool (lulus), +transferYear/transferSchool (mutasi); status kini Aktif | Lulus | Mutasi
- Subject: unik per (name, academicYear) — mapel dikelola per tahun pelajaran
- +GradeRecord (nilai per siswa+mapel+kelas1-6+semester+TA), +SemesterAttendance (sakit/izin/alpha per semester)
- Classroom level kini 1–6; seed baru: 9 kelas, 70 aktif, 18 alumni (lulus 2024 & 2025), 2 mutasi, 3.432 nilai riwayat multi-tahun (TA 2018/2019–2025/2026), 663 rekap kehadiran

**API baru/berubah:**
- GET /api/students: filter status (normalisasi alias Pindah/Keluar→Mutasi) + tahun lulus/mutasi + kelas (aktif saja) + sort numerik NIS (nis-asc/desc, compareNis membandingkan angka walau beda panjang); POST validasi NIS duplikat 409
- GET /api/students/years: daftar tahun lulus & mutasi yang benar-benar ada di data
- GET/POST /api/subjects?year= (default TA berjalan); PATCH/DELETE + hitungan cascade riwayat
- GET /api/buku-induk/summary: total aktif, L/P aktif, per kelas, lulusan tahun sebelumnya, total lulus, total mutasi, TA berjalan, mapel TA berjalan
- POST /api/buku-induk/advance-year: WAJIB {confirm:true} — naikkan kelas 1–5 (rombel tingkat+suffix berikutnya, buat bila belum ada), kelas 6 → Lulus (tahun = akhir TA ditinggalkan, kelas dikosongkan), salin mapel ke TA baru, TA sekolah +1 & semester reset 1
- POST /api/import/students: NIS patokan upsert; kolom kosong = pertahankan nilai lama (pembaruan parsial); lulus boleh tanpa kelas; hasil per baris (created/updated/skipped/error + alasan)
- POST /api/import/grades: cocok via NIS; kombinasi siswa+kelas+semester+TA agar tidak tertukar antarsemester; sel kosong tidak menghapus; validasi 0–100 dengan alasan per sel; mapel khusus dibuat otomatis; kehadiran S/I/A opsional
- GET /api/buku-induk/export: data lengkap (siswa urut NIS numerik + riwayat + kehadiran + mapel per TA) untuk PDF & rekap
- dashboard/route.ts: subject.count kini difilter academicYear berjalan
- src/lib/import-normalize.ts: parseExcelDate (serial Excel, DD/MM/YYYY, DD Month YYYY, ISO…), normalizeGender/Status, parseClassLevel, parseScoreCell, parseAcademicYear, compareNis

**Frontend (src/components/buku-induk/):**
- buku-induk-workspace.tsx: shell tab Ringkasan · Data Siswa · Siswa Lulus · Import Excel · Export + detail/form overlay; modules.ts: modul "students" → nama "Buku Induk"
- ringkasan.tsx: statistik nyata (aktif/L/P/lulusan tahun lalu/total lulus/mutasi/TA), grid per kelas, kelola mapel (tambah/edit/hapus, berlaku TA berjalan), kartu Lanjut TA dengan AlertDialog rinci + guard confirm
- daftar.tsx: "Status Siswa:" segmented pills hijau (sama tombol Tambah Siswa) di bawah judul; default Aktif + NIS Terbesar; filter tahun muncul untuk Lulus/Mutasi (hanya tahun tersedia); kelas hanya untuk aktif; jarak cukup antara kontrol sort dan tombol Siswa Lulus; tabel desktop + kartu mobile + pagination (reset via adjust-during-render, bukan effect)
- student-form.tsx: field lengkap (ayah/ibu/wali, tahun lulus+sekolah lanjutan utk Lulus, tahun mutasi+sekolah tujuan utk Mutasi); hapus DI DALAM area edit dengan konfirmasi ketik "HAPUS" (tombol terkunci sampai cocok)
- detail.tsx: biodata + keluarga + riwayat akademik per semester (mapel = kolom, nilai = baris tunggal, kolom S/I/A sempit dengan latar amber berbeda, hanya semester berisi, urut Kelas 1 Smt 1 … Kelas 6 Smt 2) + rata-rata riwayat
- lulus.tsx: filter & sort per tahun lulus tersedia, jumlah lulusan sesuai filter, badge "Lulus TAHUN" tanpa badge kelas, kolom sekolah lanjutan
- import-view.tsx: mode siswa/nilai terpisah; template siswa berisi data terkini; template nilai (kolom mapel bisa diedit, pramuat siswa aktif); pilih file → pratinjau (100 baris pertama) → Import Data/Batal → log per baris sukses/gagal + alasan; error file ditampilkan inline (tidak pernah white screen)
- export-view.tsx: pilih status (aktif+lulus+mutasi) + filter kelas/tahun sesuai status; Excel data siswa (lulus mencantumkan tahun lulus & sekolah lanjutan), PDF Buku Induk Lengkap (jsPDF landscape: kop, biodata, tahun lulus di bawah baris status, riwayat per semester, kolom kehadiran sempit amber, urut NIS), Excel rekap satu baris per siswa
- lib: excel-io.ts (template/parse/export xlsx, header fleksibel, tanggal serial) & buku-induk-pdf.ts (jsPDF+autotable dimuat dinamis)
- File lama student-data-workspace.tsx dihapus

**Quality gates:** `bun run lint` 0 error 0 warning; `bunx tsc --noEmit` bersih untuk semua file baru; dev.log bersih (semua 200).

**E2E (agent-browser, session `buku`, desktop 1440×900 + mobile 390×844):**
- Ringkasan: statistik 70/36/34/12 & per kelas live; tambah mapel "Pendidikan Pancasila" → rename "PPKn" → hapus via ConfirmDialog (VLM PASS)
- Data Siswa: sort NIS Terbesar numerik (2025xxx→2024xxx); tombol status aktif hijau (#16a34a via computed style); Lulus → filter tahun 2024 → 6 baris badge "Lulus 2024"
- Detail (Jihaan Alifa, lulusan 2024): 12 blok semester Kelas 1→6, kolom S/I/A amber sempit, sekolah lanjutan (VLM PASS); edit sekolah lanjutan via form → tersimpan
- Hapus: "HAPU" → tombol disabled; "HAPUS" → enabled; siswa tes dihapus via UI (API total=0)
- Siswa Lulus: filter 2025 → "12 lulusan pada filter 2025", badge amber, tanpa badge kelas (VLM PASS)
- Import siswa: file xlsx nyata di-upload → pratinjau → Import → log "Budi Santoso: Alamat diperbarui" (parsial) + "Siswa baru: Siti Impor ditambahkan"
- Import nilai: NIS salah → log alasan "NIS tidak ditemukan" (tanpa crash); NIS benar → "2 nilai + kehadiran tersimpan (kelas 4 smt 2 TA 2023/2024)" terverifikasi di DB (Matematika 90, IPA 85, S2/I1/A0)
- Export: 3 unduhan sukses (toast); PDF divalidasi pdfplumber: 12 halaman, kop sekolah, biodata + Tahun Lulus + Sekolah Lanjutan, header tabel [Matematika…Bahasa Inggris, S, I, A], sampai Kelas 6 Semester 2
- Lanjut TA: dialog konfirmasi rinci → "Ya, Lanjutkan ke 2026/2027" → toast "54 siswa naik kelas · 16 lulusan 2026 · 6 mapel disalin"; DB: TA 2026/2027, 16 lulusan 2026, kelas naik (1A kosong menanti PPDB), mapel tersalin; **data demo di-re-seed ke TA 2025/2026**
- Mobile 390px: overflow=false di semua tab, kartu siswa (0 tabel terlihat), pills hijau, bottom nav (VLM PASS)
- Console & page errors: 0 (hanya HMR); data tes dibersihkan (siswa/Siti/alamat/mapel ekstra via re-seed)

## Task ID 7-a — attendance, grades, report-cards
- Implemented 3 workspace modules wired to the live REST API (Prisma/SQLite), following the golden reference (`student-data-workspace.tsx`): react-query + mutations, toasts via sonner, filter bar, desktop table (`hidden md:block`) + mobile cards (`md:hidden`), `rowVariants` framer-motion animations.
- `src/components/workspace/attendance-workspace.tsx` — daily roster per class+date (`GET /api/attendance`), 4 status pill buttons (hadir=emerald/sakit=amber/izin=sky/alpha=rose) with local draft overrides keyed by date|class, "Tandai Semua Hadir", date navigator (‹ prev / formatted ID date / next › + "Hari Ini"), client-side name/NIS search, summary badges (total, per-status, % kehadiran), "Sudah diisi ✓" badge when `filled`, CSV export, bulk upsert save (`POST /api/attendance` → toast "Absensi kelas X tersimpan" → invalidate `['attendance']` + `['dashboard']`), `takeClassFocus('attendance')` preselection on mount.
- `src/components/workspace/grades-workspace.tsx` — score entry grid per class+subject+semester/TA (defaults from `GET /api/settings`), Tugas/UTS/UAS inputs (h-9, centered, 0–100, green focus ring), live computed Nilai Akhir badge (≥85 green / ≥70 blue / ≥60 amber / <60 red), StatRow (jumlah siswa, rata-rata kelas, belum lengkap, ≥90), dirty-row tracking so save only POSTs changed rows (`POST /api/grades` → toast "Nilai {subject} kelas {X} tersimpan" → invalidate `['grades']` + `['dashboard']` + reset local drafts), CSV export, recorded-dot per row.
- `src/components/workspace/report-cards-workspace.tsx` — student list with avg badge, "x/5 mapel" fill count, attendance chip (H/S/I/A), StatRow; click → Sheet (`w-full sm:max-w-2xl`) rendering a printable RAPOR: `/logo.svg` letterhead + school identity, "LAPORAN HASIL BELAJAR" title, identity grid, subjects table with rata-rata row, Ketidakhadiran box, Wali Kelas / Kepala Sekolah signatures with `formatDateIDLong(new Date())` city/date line. Print = "Cetak Rapor" → `#rapor-print` fixed overlay + injected print CSS (`body *` hidden except overlay, `.no-print` banner) → `window.print()` → auto-reset; header "Cetak" prints the selected student.
- Bug fixes over the prior in-progress versions: corrected double-prefixed POST paths (`/api/attendance` → `/attendance`, `/api/grades` → `/grades` — the api helpers already prepend `/api`, confirmed 404 via curl before fix); added local-draft reset on grades save success.
- Quality gates: `bun run lint` clean (exit 0, no errors/warnings); dev.log clean (all 200s); curl round-trip tests for POST /api/attendance & POST /api/grades pass (test data restored afterwards).
- E2E (agent-browser, isolated session `task7a-03e363425671`): Absensi — pill click updates summary (Hadir 7/Sakit 1), Tandai Semua Hadir → 8/0, Simpan → toast "Absensi kelas 6A tersimpan", reload shows "Sudah diisi ✓" (persisted), dashboard "Isi absensi" → preselects Kelas 6B, date navigator + "Hari Ini" work; Nilai — edit tugas 67→95, live rata-rata 76,6, Simpan → toast "Nilai Matematika kelas 6A tersimpan · 1 siswa" (only changed row sent), reload shows 95 (restored to 67 after test); Rapor — table + mobile cards render, sheet opens with full rapor document (letterhead, 5 subjects, attendance, signatures "Sari Rahayu"/"Drs. H. Ahmad Subarjo, M.Pd.", "Bandung, Rabu, 25 November 2026"), print flow verified via JS hook (overlay renders with document + banner, `window.print()` called once, style injected then removed, overlay unmounts); mobile 390×844: no horizontal overflow, attendance pills 42px touch targets, grades shows 24 compact inputs / 0 tables. `agent-browser errors` empty across all modules.

## Task ID 7-c (audit round) — library, letters, inventory
- Audited the 3 pre-written workspaces (`library-workspace.tsx`, `letters-workspace.tsx`, `inventory-workspace.tsx`) against spec. No double `/api` prefix found (all apiGet/apiPost/apiPatch/apiDelete calls correct); exports, tabs, filters, query keys (`library-books`/`library-loans`/`students-all`/`letters`/`inventory` + `dashboard` invalidation), category/condition color maps, and desktop-table + mobile-card layout were already compliant.
- **library-workspace.tsx — fixed 1 crash bug + 2 gaps**: (1) CRITICAL: ConfirmDialog `desc` called a non-existent `confirmDeleteDesc()` helper → `tsc` error TS2552 and guaranteed ReferenceError the moment any delete confirm opened (book or loan); added the helper (book/loan variants). (2) Added `booksQ.isError`/`loansQ.isError` retry EmptyStates (pattern from announcements-workspace). (3) Spec "overdue rows highlighted rose": added `bg-rose-50/50` row tint (desktop) + `border-rose-200 bg-rose-50/30` (mobile cards) for overdue active loans, on top of the existing rose badge/due-date.
- **letters-workspace.tsx — fixed 3 issues**: (1) Design rule "max one HandwrittenText per module" was violated (dialog title + sheet) — removed the dialog accent, kept the sheet one. (2) Signature block used `new Date()` instead of the letter's own date — now `formatDateIDLong(letter.date)`. (3) Cetak printed the whole app (sidebar + table + sheet backdrop) because it called bare `window.print()` from inside the Sheet; extracted the preview into a `LetterDocument` component and switched Cetak to the codebase's clean-print pattern (report-cards): `#letter-print` fixed overlay + injected `@media print` CSS (`body *` hidden except overlay) + try/catch `window.print()` + auto-reset. Spec mechanism preserved (window.print + `print:` variants + `no-print` on chrome). Also added `lettersQ.isError` retry state.
- **inventory-workspace.tsx — 1 gap**: added `itemsQ.isError` retry EmptyState (orange). Create/edit/delete/CSV flows were already correct.
- Quality gates: `bun run lint` clean; `bunx tsc --noEmit` → zero errors in the 3 files (remaining project errors are pre-existing in unrelated files); dev.log clean (all 200s). NOTE: the shared dev server died mid-audit with a transient turbopack "can't spawn worker thread (EAGAIN)" panic (env resource contention, not a code issue) — restarted it with the same `bun run dev` script and re-verified everything after recovery; 2 stale ChunkLoadErrors from the outage were cleared and did not recur.
- E2E (agent-browser, isolated session `task7c`): login via demo button → shell loads. Perpustakaan — 12 books, stats 12/163/160/3; borrow dialog (search "Dinda" → pick → 14 hari) → toast "Buku dipinjamkan ke Dinda Puspita… jatuh tempo 9 Desember 2026"; Peminjaman tab shows new loan first; Kembalikan → toast + status "Kembali"; test loan then deleted via ConfirmDialog (exercises the fixed desc helper — renders correctly); Terlambat filter → 3 overdue rows, rose row tint verified in DOM. Surat Sekolah — 5 letters; detail Sheet letterhead OK (logo.svg, SDN 3 Bandung, Nomor/Kepada/Kepala Sekolah, signature "Bandung, Selasa, 6 Oktober 2026" = letter date); status quick buttons → toast + badge updates (restored original); Cetak verified via JS hook (window.print called with `#letter-print` overlay + isolation style present, overlay cleaned up); created "Surat Tes QA 7C" → appears (6) → deleted via ConfirmDialog → 5. Inventaris — 12 items, stats 198/9/2/1; created "Tes QA Barang" qty 2 → toast, 13 rows, stats 200/10/2/1; deleted via ConfirmDialog → 12 rows, stats restored. All test data cleaned (API counts back to 12 books / 5 loans / 5 letters / 12 items). Mobile 390×844: all 3 modules render cards (0 visible tables), `scrollWidth <= clientWidth` true everywhere. `agent-browser --session task7c errors` → empty.

## Task ID 7-d (audit round) — ppdb, announcements, settings
- Audited the 3 pre-written workspaces against spec. **No double `/api` prefix** (grep of all workspace files for `'/api` → 0 matches); exports `PpdbWorkspace`/`AnnouncementsWorkspace`/`SettingsWorkspace` wired in `app-shell.tsx`; query keys (`ppdb`/`school`/`announcements`/`dashboard`) and prefix invalidations (also refreshes the bell's `['announcements','recent']`) correct; API shapes verified against `src/app/api/{ppdb,announcements,settings}` routes + seed (6 applicants, 5 announcements, school singleton).
- **ppdb-workspace.tsx — fixed 2 gaps**: (1) No error state — a failed `GET /api/ppdb` showed the misleading "Belum ada pendaftar" empty state; added `ppdbQ.isError` retry EmptyState (sky Coba Lagi button). (2) PPDB banner rendered `{ppdbAnnounce}` raw — null would render an empty paragraph; added fallback copy ("Silakan hubungi kantor sekolah…"). Kept: client-side status tab filter (keeps summary global), `🎉 {name} diterima! Selamat datang di {school.name}` toast (school name from the shared `['school']` query), detail sheet with local status sync, CSV export, `registeredAt` default `toISODate()`.
- **announcements-workspace.tsx — fixed 1 gap + 1 a11y warning**: (1) Added `announcementsQ.isError` retry EmptyState (fuchsia). (2) Added `aria-describedby={undefined}` to the form DialogContent to silence the Radix "Missing Description" console warning. Kept: pinned-first card feed, pin/unpin toggle, line-clamp-3 + "Baca selengkapnya" (>160 chars), author default from `useAuthUI` user, priority client-side filter with global stats.
- **settings-workspace.tsx — fixed 2 issues**: (1) Dirty-flag desync — the API PATCH trims strings, so saving e.g. " 022-… " left `profileDirty/yearDirty` true ("Ada perubahan belum disimpan" persisted + save stayed enabled); both save handlers now sync local forms from the PATCH response (`setProfileForm(toProfileForm(updated))` / `setYearForm(toYearForm(updated))`). (2) `next/image` aspect-ratio warning — logo declared 40×40 (square props) for the 158×63 wide `logo.svg`; corrected to `width={100} height={40}` (matches intrinsic 2.5:1 ratio, rendered h-10 w-auto → warning gone). Also added `aria-describedby={undefined}` to n/a — settings has no Dialog; verified Profil Saya `updateUser` flow (local zustand only) and role labels.
- **ppdb-workspace.tsx a11y**: same `aria-describedby={undefined}` fix on the registration form dialog (warning confirmed gone in browser).
- Quality gates: `bun run lint` clean (exit 0, zero errors/warnings in the 3 files); dev.log clean (all 200s, no compile errors). Note: the shared dev server on :3000 died mid-audit (EADDRINUSE flap from parallel agents + a turbopack thread panic); recovered it with the project's own `bun run dev` script — no build, same command/config.
- E2E (agent-browser, isolated session `task7d`): login via demo fill → app. **PPDB**: sky PPDB-open banner with announce text, stats 6/4/1/1 (pre-audit state), tabs with counts; clicked Terima on the Menunggu applicant (Cinta Amelia) → toast "🎉 Cinta Amelia diterima! Selamat datang di SDN 3 Bandung" + badge→Diterima + stats re-fetched (5/0/1) — left as realistic data per instructions; detail sheet of Fariz Abdurrahman renders sky gradient header + 8 identity tiles + Alamat/Catatan + "Ubah ke Menunggu"/Edit/Hapus; new registrant flow: "Tambah Pendaftar" → name only → POST → toast + PPDB-2027-007 card at top (Menunggu) → mobile Tolak quick action → toast.warning + badge Ditolak → deleted via detail sheet ConfirmDialog (data restored to the 6 seed rows). **Pengumuman**: 5 cards (pinned "Jadwal UAS" first with Disematkan chip), stats 5/2/1/2, "Baca selengkapnya"⇄"Tutup" toggle works, priority filter Penting → 2 cards, "+ Buat Pengumuman" (penulis pre-filled "Sari Rahayu") → new "Tes QA Pengumuman" card at top of non-pinned feed + toast → deleted via actions → ConfirmDialog → gone (5 cards again). **Pengaturan**: profile loads (SDN 3 Bandung, Jl. Pahlawan No. 45), telepon edit → Simpan enabled → toast "Profil sekolah tersimpan" → button re-disabled (dirty correctly resets, verifies the PATCH-response sync fix) — phone restored to 022-1234567 after test; Tahun Ajaran card (TA 2025/2026, Smt 1, PPDB switch checked=true reflecting server state, announce textarea visible), Profil Saya (disabled email/role, editable nama/jabatan/HP; updateUser save → toast, restored), Tentang Lahseko (logo, tagline, v1.0 Beta, values line, DoodleSquiggle + HandwrittenText). Console: both form dialogs now `aria-describedby=null` in DOM, 0 Radix warnings, 0 next/image warnings. Mobile 390×844: PPDB (6 cards), Pengumuman (5 article cards), Pengaturan (4 sections) all render card layouts with `scrollWidth<=clientWidth` → true. `agent-browser errors` → empty.

## Task ID 7-e (audit round) — homepage
- Audited all 11 homepage files (`src/components/homepage/`) against the Lahseko brand spec. The restyle was already largely compliant: periwinkle #617CD1 hierarchy (header accents, hero DoodleUnderline, brand-600 primary buttons with shadow-brand-600/25 + hover -translate-y-0.5, footer CTA hover), light/airy backgrounds (white / brand-50 tints / `from-brand-50/70 via-white to-amber-50/30` hero — no heavy orange/rose gradients anywhere), white cards `border border-border/70 rounded-2xl shadow-sm` with hover lift, rounded-xl buttons (no pills), 13 module cards using the MODULES registry chips, ≤1 Caveat annotation per section (hero 2 floating doodles, CTA 1), logo 2.5:1 ratios (140×56, 125×50), all CTAs wired to `openLogin()`, footer `mt-auto` inside the flex column.
- **cta-section.tsx — fixed 1 issue**: dead "Hubungi Kami" outline button (no onClick/href — nothing happened on click; violated "all CTAs wired to openLogin()"; spec §11 describes a single white button). Removed it; the CTA panel now has the one white "Daftar Sekarang — Gratis" button wired to `openLogin()`.
- **modules-section.tsx + how-it-works-section.tsx — fixed anchor offset**: `#fitur` / `#cara-kerja` are nav + hero "Lihat Fitur" targets but had no scroll margin, so section headings landed under the sticky h-16 header; added `scroll-mt-20` to both sections (verified: after clicking "Lihat Fitur", section top = 80px = header 64 + 16 breathing room).
- **header.tsx — fixed 1 a11y console warning**: mobile Sheet triggered Radix "Missing Description/aria-describedby for {DialogContent}" on every open; added sr-only `SheetDescription` ("Menu navigasi Lahseko: jelajahi fitur atau masuk ke akun Anda."). Warning confirmed gone after clear + reopen.
- Verified non-issues: hero copy is "Kelola Sekolah Lebih Mudah" (clean grammar, no "dengan Lebih" typo); stats counters animate with id-ID formatting (500+ / 10.000+ / 100.000+ / 34); handwriting restraint OK (hero "gampang banget!", stats "dan terus bertambah!", modules "Populer!", benefits "Khusus guru!", testimonials 1, steps "Langsung pakai!", FAQ 0, CTA 0); touch targets ≥44px (h-11 buttons/links, h-13 hero CTAs); footer "dibuat dengan ♥ untuk sekolah Indonesia" present.
- Quality gates: `bun run lint` clean (exit 0, zero errors/warnings); dev.log clean (only 200s + successful compiles, no errors); no `bun run build` run (per instructions).
- E2E (agent-browser, isolated session `task7e`, desktop 1440×900): all sections render in DOM + visually (VLM-verified full-page screenshot /tmp/homepage-audit.png — hero, stats, 13 module cards, 4 benefits, 3 testimonials with amber stars + avatar initials, 3 numbered steps brand/emerald/amber, 6-item FAQ accordion, brand-gradient CTA panel with paper-dots, dark footer at the very bottom); "Masuk" → login page "Selamat datang kembali 👋"; back → hero "Mulai Gratis" → login page; mobile menu "Masuk" and "Mulai Gratis" → login page; "Lihat Fitur" anchor scrolls to modules (top=80px, not hidden under sticky header); FAQ accordion opens with brand-50/60 tint; `scrollWidth <= clientWidth` → true at 1440×900 and 375×844; footer bottom == document scrollHeight (sticks to bottom); sticky header verified live (top=0, position=sticky at scrollY 2500 — the "mid-page header" in full-page captures is a known sticky-capture artifact, disproven in viewport); `agent-browser errors` → empty; console shows only React DevTools/HMR info — zero next/image ratio warnings, zero Radix warnings. Mobile 375×844: hamburger opens Sheet (logo, Fitur/Cara Kerja links, Masuk + Mulai Gratis), full-page screenshot /tmp/homepage-mobile-audit.png — clean single-column stacking, no overflow, no text overlap (VLM PASS).

## Task ID 8 — Final QA & Release Readiness
Agent: Main

- Full-system E2E via agent-browser: homepage (all 8 sections), login (demo flow), app shell (sidebar/topbar/bottom-nav/drawer/command palette/notifications), all 14 workspaces render with live API data — zero console/page errors
- Fixed globally: Radix DialogContent/SheetContent "Missing Description" warnings (aria-describedby={undefined}) across 8 workspace files
- Fixed homepage defects found via VLM visual review: hero mockup chart bars not rendered (height class variable never applied), outdated "34 Provinsi" stat → 38, modules grid imbalance (2/3/4/5-col responsive)
- Verified mobile 390px & 375px: bottom nav + drawer, card layouts, zero horizontal overflow
- Restored demo data state (Dafa Hidayat → Menunggu so PPDB verification flow is demonstrable; attendance for 5 classes left unfilled for realistic first-run experience)
- bun run lint: 0 errors 0 warnings; dev.log: no compile errors; all API endpoints verified
- Removed dead coming-soon.tsx placeholder

### Final architecture summary
- Frontend: Next.js 16 App Router SPA at `/` (zustand view-switching: home → login → app), TanStack Query for server state, framer-motion micro-animations, sonner toasts
- Design system: brand tokens from official logo #617CD1 (brand-50..900), Plus Jakarta Sans + Caveat, module identity colors registry (src/lib/modules.ts), shared components (PageHeader, StatRow, states, ConfirmDialog), handwriting accents used sparingly
- Backend: 15 Prisma models (SQLite), 20 REST route files under /api, sha256 credential auth with zustand-persist session
- Data: realistic Indonesian school seed (SDN 3 Bandung: 48 siswa, 8 guru, 6 kelas, 448 absensi, 240 nilai, 12 buku, 5 pinjaman, 14 transaksi keuangan, 39 tabungan, 12 inventaris, 5 surat, 5 pengumuman, 6 PPDB)

## Revisi UI/Workflow — Des 2026 (session 5)
- Logo: favicon (icon.png 512 & apple-icon.png 180) dirasterisasi dari logo Lahseko resmi via sharp — ikon "z" lama hilang; public/logo.svg & logo-white.svg sudah wordmark Lahseko
- Hak akses modul: User.allowedModules (JSON, null=semua) + /api/users CRUD (guard admin/operator via header x-user-id; self-edit diperbolehkan untuk data pribadi) + login mengembalikan allowedModules; filter di sidebar/palette/dashboard/bottom-nav + AppShell guard redirect; seed sari dibatasi 6 modul
- Menu bawah kustom: auth-store.mobileNav (persist per perangkat) + Pengaturan → "Menu Bawah (Ponsel)" (maks 4, pratinjau langsung) + mobileNavForUser()
- Lanjut TA dipindah ke Pengaturan (AdvanceYearSection) dengan konfirmasi KETIK "LANJUTKAN"; Ringkasan Buku Induk kini hanya menampilkan kartu petunjuk ke Pengaturan
- Pas foto siswa: Student.photo (data URL), upload di form siswa (crop 3:4 + kompres via src/lib/photo.ts), tampil di detail & PDF; dihapus dari payload daftar siswa (hemat), ikut di /api/buku-induk/export
- PDF Buku Induk siap cetak: halaman sampul, kotak pas foto 3×4 per siswa, nomor halaman "Halaman X dari Y", blok semester tak terpotong, footer sekolah (src/lib/buku-induk-pdf.ts di-rewrite)
- Nilai "Input Cepat": mode input fokus satu kolom (TP/STS/SAS) — chip kolom dengan hitungan terisi, satu input besar per siswa, autosave per sisap 800ms (partial update), navigasi keyboard Enter/panah, progress bar (src/components/grades/input-quick.tsx)
- Kop surat kustom: School.kopLine1-3/kopAddress/kopContact/kopLogo + editor di Pengaturan dengan pratinjau + LetterDocument memakai kop (fallback profil sekolah)
- Seed: 2 user + 1 (Ratna dibuat via UI saat verifikasi), kop default terisi
- Verifikasi: lint 0/0; e2e agent-browser — login sari (6 modul, guard redirect), admin (semua section settings), buat akun Ratna → login Ratna hanya 5 modul; konfirmasi ketik LANJUTKAN (disabled→enabled, tidak dieksekusi); kop surat edit+save+revert; surat preview pakai kop; upload pas foto → detail + export + PDF halaman 127; export PDF 127 halaman (footer terverifikasi 120dpi); Input Cepat render + VLM check; menu bawah diganti (Nilai→Rapor) live

## Task ID 10 — Absensi: hari efektif, export Excel, import format resmi, persiapan semi-final
Agent: Main

**Database (prisma/schema.prisma):**
- +AttendanceConfig (singleton, schoolDays JSON "[1,2,3,4,5]" = Sen–Jum default)
- +Holiday (date unik + name, cth. "Kemerdekaan RI") — hari libur nasional/khusus

**Lib baru:**
- src/lib/attendance-days.ts: getAttendanceConfig, computeDayInfo (efektif = hari masuk & bukan libur), monthDayInfos, semesterRange (Ganjil Jul–Des / Genap Jan–Jun), datesInRange
- src/lib/attendance-excel.ts (ExcelJS, server-side): sheet Bulanan (kop, kolom tanggal 01–31, H/S/I/A, libur MERAH + keterangan pada baris siswa pertama, S/I/H/JLH, blok tanda tangan kepala sekolah + wali kelas), sheet Persentase Bulanan & Semester (H/S/I/A + %), sheet Petunjuk (template); buildTemplateWorkbook / buildExportWorkbook / workbookToBuffer
- src/lib/db.ts: dukung Turso — DATABASE_URL libsql://… otomatis pakai driver adapter @prisma/adapter-libsql (untuk deploy Vercel; lokal tetap file SQLite)
- prisma/seed.ts kini pakai koneksi dari src/lib/db (bisa seed ke Turso)
- next.config.ts: serverExternalPackages exceljs + @libsql/client + @prisma/adapter-libsql

**API baru/berubah:**
- GET/PUT /api/attendance/config: hari masuk (0=Min..6=Sab) + daftar libur replace-all per field; ?month= → effectiveCount
- GET /api/attendance: +dayInfo (effective/dayName/holidayName/reason); POST menolak (422) tanggal tidak efektif
- GET /api/attendance/recap: +effectiveDays, effectiveCount, schoolDays
- GET /api/attendance/template?month&classId: xlsx template format resmi (libur merah + keterangan)
- GET /api/attendance/export?month&classId: xlsx 3 sheet (Bulanan, Persentase Bulanan, Persentase Semester)
- POST /api/attendance/import: cocok siswa via NIS lalu NAMA (case-insensitive); +holidays[] → upsert ke Holiday
- src/lib/api.ts: +apiPut, +apiDownload (blob + auth header)
- src/lib/excel-io.ts: parseAttendanceImport mendukung format resmi (NO|NAMA SISWA|L/P|tanggal 01–31|S|I|H|JLH; keterangan libur pada baris siswa pertama → holidays[]) & format lama NIS; baris tanda tangan otomatis dilewati

**UI (attendance-workspace.tsx):**
- Tab 4 "Pengaturan Hari": toggle hari masuk (preset 5/6 hari) + simpan; CRUD hari libur (auto-save per aksi); pratinjau "N hari efektif bulan ini"
- Absensi Harian: banner merah bila bukan hari efektif (alasan: libur nama / hari non-masuk); Simpan + pil status + Tandai Semua Hadir dinonaktifkan
- Rekap Bulanan: badge "N hari efektif", kolom "Terekam / Efektif" (x/y), tombol Ekspor Excel (utama) + CSV Siswa/Harian
- Import: template server (unduh via apiDownload), info "N hari efektif · hari masuk", pratinjau kolom libur merah + ×, deteksi hari libur (checkbox simpan default on), import nama+NIS
- login-page.tsx: kartu akun demo 2 tombol (Guru sari@/lahseko123, Admin admin@/admin123) klik-isi

**Dokumen:**
- download/TUTORIAL-INSTALASI.md + TUTORIAL-INSTALASI.md (root): panduan instalasi lokal (bun/node, .env, db:push, seed), akun demo, push GitHub, deploy Vercel + Turso (schema.sql via prisma migrate diff, token, env vars), backup/pindah data via spreadsheet (export/import Excel), FAQ

**Verifikasi:** lint 0/0; API — dayInfo benar (Senin efektif; Sabtu/Minggu & Natal ditolak), POST 422 pada libur, template 10,6 KB & export 12,5 KB (3 sheet, merah FFF0F0, keterangan Natal, JLH/persentase benar, semester 131 hari), import nama case-insensitive + holiday upsert; parser — format resmi & lama, 0 invalid setelah fix blok tanda tangan; e2e agent-browser — login demo (klik-isi), 4 tab, banner Sabtu + Libur: Hari Raya Natal dengan Simpan disabled, toggle/preset/simpan hari masuk, tambah & hapus libur, ekspor Excel terunduh & valid, unduh template, unggah file terisi → pratinjau 44 sel + 1 libur terdeteksi → import sukses, rekap 22/22 95%, mobile 390px & footer sticky, 0 error console/dev.log

## Revisi 6 (session Des 2026) — PDF Buku Induk, Nilai, Rapor predikat, akses kelas guru

**1. PDF Buku Induk (src/lib/buku-induk-pdf.ts):**
- Label NISN → "Nomor Induk Siswa Nasional" (baris isian halaman 1)
- Jarak nama siswa dari banner "A. KETERANGAN SISWA": row1Y +4,2mm (font besar tidak lagi menempel banner; dikompensasi gap NISN 7,6→6,2 & dua gap 1,4→0,8 agar halaman 1 tetap muat)
- Jumlah kolom mapel tabel prestasi kelas 1–6 kini mengikuti mata pelajaran yang ada: helper subjectsForLevel (master mapel tahun pelajaran kelas tsb. + mapel ekstra data siswa); tanpa data → 6 kolom isian (sebelumnya min 6 / 10 kosong)

**2. Menu Nilai:**
- Tulisan "ULANGAN" dihapus dari chip ASTS/ASAS (prop badge ColumnChip dihapus) + tooltip "(ulangan …)" dibersihkan
- Setelah simpan nilai, mode edit DIPERTAHANKAN (setEditMode(false) dihapus dari onSuccess) — tombol "Simpan Nilai" tetap tersedia untuk lanjut mengisi

**3. Menu Rapor — rentang predikat dapat diatur:**
- grade-math.ts: +PredicateThresholds {sangatBaik, baik, cukup} + DEFAULT_PREDICATES (90/80/75) + validPredicates; predicateLabel & buildUraian menerima thresholds
- Schema: RaporConfig + predSangatBaik/predBaik/predCukup (db push)
- /api/report-cards/config: GET mengembalikan {lm,asts,asas,predicates}; PATCH validasi opsional bobot dan/atau rentang (Cukup < Baik < Sangat Baik ≤ 100)
- /api/report-cards: thresholds dipakai buildUraian → deskripsi capaian kompetensi per TP berubah sesuai rentang; response +predicates
- UI: dialog "Bobot Nilai" → "Bobot & Predikat" (input SB/B/C + bar pratinjau rentang berwarna + pesan error inline + Simpan Pengaturan); badge "Predikat: SB ≥ 90 · B ≥ 80 · C ≥ 75" di filter bar

**4. Akses kelas guru (hanya kelas yang diberi operator/kepsek):**
- Schema: User.allowedClasses (JSON id kelas; null = semua; berlaku utk role guru)
- api-helpers: parseAllowedClasses, allowedClassIdsForUser, classAccessError, studentAccessError (guard)
- Login & /api/users (GET/POST/PATCH [id]): allowedClasses masuk publicUser; field sensitif (admin-only)
- /api/classes: difilter per guru → SEMUA selector kelas di app otomatis terbatas
- Guard 403 di endpoint class-scoped: attendance (GET/POST), attendance recap/export/template/import, grades (GET/POST), grades export/import, report-cards (GET), decision, note (via kelas siswa); /api/students GET difilter + POST dijaga
- UI Pengaturan → Akun & Hak Akses: section "Kelas yang Diampu" (switch semua kelas + grid checkbox kelas + jumlah siswa) hanya saat role guru; chip hijau daftar kelas di baris akun; validasi minimal 1 kelas
- auth-store AuthUser.allowedClasses

**Verifikasi:** lint 0/0; tsc 0 error baru (68 error pre-existing sama sebelum/sesudah); restart dev server (stale module Turbopack setelah tambah export api-helpers); curl — login (allowedClasses), config GET/PATCH predikat valid+invalid, guard guru: sari dibatasi 6A+6B → classes list [6A,6B], grades/recap 5A 403, 6A 200, students total 16, restore; smoke-buku-pdf 5 hal + VLM hal 2 ("Nomor Induk Siswa Nasional", nama tidak menempel banner) & hal 3 (kelas 1: 2 kolom mapel, kelas 5: 2, kosong: 6); e2e agent-browser — admin: Nilai (tanpa tulisan Ulangan; edit ASTS 93 → Simpan → toast tersimpan & tombol Simpan Nilai MASIH ADA → restore 92), Rapor (dialog Bobot & Predikat: ubah C≥70/B≥78 → toast + badge; invalid B=60 → error + tombol disabled; restore 90/80/75; sheet rapor uraian ok), Pengaturan (edit Sari → pilih 6A+6B → chip "6A, 6B"), login Sari → selector kelas Nilai & Buku Induk hanya 6A/6B, restore → semua 9 kelas kembali; mobile 390px dialog Bobot & Predikat 0 overflow; agent-browser errors kosong; dev.log semua 200

## Revisi 7 (session Des 2026) — Cetak kelas rapor, PDF Buku Induk spasi & pilihan, lanjut TA berbasis keputusan

**1. Menu Rapor — tombol Cetak Kelas (semua rapor satu kelas):**
- Tombol header "Cetak" (sebelumnya mati: disabled sampai pilih siswa) → "Cetak Kelas (N)": aktif saat kelas punya siswa
- printJob mode 'single' | 'all'; mode all merender SEMUA RaporDocument kelas terpilih di overlay #rapor-print
- CSS cetak tambahan mode rapor-bulk: tiap .rapor-sheet break-after: page (tiap rapor halaman sendiri — siap "Simpan sebagai PDF"), footer identitas jadi static (tidak tumpang tindih antar siswa)
- Cetak per siswa di sheet rapor tetap (mode single); verifikasi: printed=1, docCount=8, kelas rapor-bulk; mobile 390px juga 8 dokumen

**2. PDF Buku Induk (src/lib/buku-induk-pdf.ts):**
- Perbaiki bug spasi: offset row1Y (4,6 mm) kini benar-benar dipakai untuk baris 1–7 (sebelumnya hanya posisi foto — nama tebal 11pt menempel banner "A. KETERANGAN SISWA"); gap seksi 0,8→0,5 (2×) sebagai kompensasi → halaman 1 tetap muat
- Tulisan "Naik / Tidak Naik *) · Tanggal: …" (dan "Lulus / Tidak Lulus" kelas 6) DIHAPUS dari blok nilai prestasi; drawChoiceSegmentsRight dihapus; legenda "*) Coret yang tidak perlu" halaman 2 dibersihkan
- Blok nilai prestasi kini per (tingkat kelas, tahun pelajaran): siswa tinggal kelas / tidak lulus mendapat blok tersendiri tiap tahun pengulangan, ditandai "(mengulang)"; kehadiran dipetakan per kelas-semester-TA; tingkat tanpa data tetap formulir kosong
- Verifikasi VLM: nama tidak menempel banner; 2 blok Kelas 3 (TA 2026/2027 + TA 2027/2028 mengulang) dengan S/I/A tahun-terpisah benar; tanpa teks Naik/Tidak Naik

**3. Lanjut TA berbasis keputusan (hanya naik & lulus yang dipindah):**
- /api/buku-induk/advance-year: +GET pratinjau (analyzeAdvance — tanpa mengubah data); POST kini membaca ClassProgress siswa per tingkat kelas (tahun berjalan): kelas 1–5 "naik" → naik; kelas 6 "lulus" → Lulus+graduateYear; "tinggal"/"tidak-lulus"/belum ada keputusan → TETAP di kelas (mengulang) dan masuk daftar konfirmasi
- Response POST +tinggal[]/tidakLulus[]/belum[] (nama+kelas) untuk notifikasi
- advance-year-card.tsx: kartu menampilkan ringkasan (X naik, Y lulus, Z tinggal/tidak lulus, belum diputuskan); dialog konfirmasi menampilkan kotak daftar siswa TINGGAL KELAS (amber), TIDAK LULUS (rose), BELUM ADA KEPUTUSAN (slate, dengan petunjuk Rapor → Keputusan) + catatan "daftar nilai Buku Induk terpisah per tahun pengulangan"; toast sukses menyebutkan nama yang tinggal/tidak lulus; refetch pratinjau tiap dialog dibuka
- Verifikasi curl penuh: set keputusan 1A (6 naik, 1 tinggal) & 6A (7 lulus, 1 tidak lulus) → preview benar → POST: promoted 6, graduated 7, Elok tetap 1A, Dani tetap 6A Aktif, mapel tersalin, TA → 2026/2027; DB dikembalikan ke kondisi awal setelah uji
- DB: penulisan uji cula → SQLITE_READONLY pada dev server (WAL) → restart server diperlukan setelah manipulasi db via prisma CLI

**4. Pengaturan tahun pelajaran:**
- Input Tahun Ajaran (sudah ada) kini divalidasi: format YYYY/YYYY + tahun berurutan (error toast "Tahun ajaran harus berurutan cth. 2024/2025")

**Verifikasi:** lint 0/0; tsc 71 error pre-existing (sama sebelum/sesudah); smoke PDF 7 hal + VLM (spasi, blok mengulang, S/I/A per tahun); e2e agent-browser — login admin: Rapor Cetak Kelas (8 dokumen + CSS bulk ter-inject), Cetak Rapor per siswa (1 dokumen), dialog Bobot & Predikat utuh; Pengaturan: kartu lanjut TA + dialog daftar tinggal/tidak-lulus/belum (VLM PASS di 1440×900), ketik LANJUTKAN → tombol aktif → Batal; validasi tahun (format + berurutan toast); Buku Induk → Export → Unduh PDF Lengkap 200 tanpa error; mobile 390×844: tombol Cetak Kelas (8 dokumen), dialog lanjut TA muat viewport (VLM PASS); dev.log semua 200

## Revisi 8 (session Des 2026) — Pengaturan guru dibatasi (keamanan data sekolah)

**1. Menu Pengaturan untuk guru — hanya 3 seksi pribadi:**
- settings-workspace.tsx: `isGuru = user?.role === 'guru'` — Profil Sekolah, Tahun Ajaran & PPDB, Lanjut ke TA Berikutnya, dan Kop Surat disembunyikan (`{!isGuru && …}`); yang tampil hanya: Menu Bawah (Ponsel) → Profil Saya → Tentang Lahseko. Semua state/handler tetap utuh (hanya render kondisional).
- Perbaikan label peran: ROLE_LABELS kunci `'kepala-sekolah'` → `'kepsek'` (sebelumnya kepsek tampil "Kepsek" mentah di Profil Saya).

**2. Guard API level-server (bukan sekadar sembunyikan UI):**
- PATCH /api/settings → 403 "Akses ditolak. Guru tidak dapat mengubah pengaturan sekolah." untuk role guru (resolve user via requireUser / header x-user-id; sesi tanpa header tidak diblokir — kompatibilitas pola lama). GET tetap terbuka semua peran (data sekolah dipakai di seluruh app).
- POST /api/buku-induk/advance-year → 403 untuk guru (sebelum cek {confirm:true}); GET pratinjau tetap terbuka.
- Kop Surat menyimpan via PATCH /api/settings → otomatis terlindungi. Menu Bawah murni preferensi perangkat (zustand persist, tanpa API) → tetap berfungsi untuk guru. Satu-satunya penulis tabel School kini terjaga.

**3. Modul 'settings' selalu bisa diakses (titik masuk pengaturan pribadi):**
- modules.ts canAccessModule: pengecualian `key === 'settings'` → selalu true — tanpa ini akun guru whitelist-lama (tanpa 'settings') tidak punya menu Pengaturan sama sekali sehingga Profil Saya tak terjangkau. Sidebar, guard app-shell, command-palette, grid dashboard, dan mobileNavForUser otomatis mengikuti (semua lewat canAccessModule). Whitelist lama di DB/seed yang belum memuat 'settings' tetap aman & valid.
- TIDAK mengubah prisma/seed.ts (tidak perlu — aturan akses di satu tempat).

**4. UserAccountsSection senyap untuk non-admin:**
- user-accounts.tsx: `isAdmin` dihitung sebelum hook; useQuery ['users'] dan ['classes'] kini `enabled: isAdmin` — untuk guru/kepsek section render null TANPA menembak GET /api/users (sebelumnya 403 + retry → noise console).

**Verifikasi:** lint 0/0; dev.log bersih (compile ulang `/` OK); curl — PATCH /api/settings guru 403 / admin 200, POST advance-year guru 403 (sebelum cek confirm) / admin tanpa confirm 400, GET pratinjau 200; e2e agent-browser — login sari (guru): sidebar ada "Pengaturan", halaman PERSIS 3 seksi (Menu Bawah, Profil Saya, Tentang Lahseko), tanpa 403 /api/users di console, menu user "Profil & Pengaturan" mendarat di Pengaturan (tidak mental ke Dashboard); login admin: 8 seksi lengkap tanpa error console.

## Task ID 11 — Revisi UX 4 modul (jadwal, surat, pengaturan, PPDB) + satu pintu mapel
Agent: Main

Permintaan pengguna: modul Jadwal Pelajaran "berantakan & membingungkan", penomoran surat "tulis sendiri" membingungkan, hapus ekspor/impor di Pengaturan, pindahkan pengaturan PPDB ke modul PPDB sendiri.

**1. Jadwal Pelajaran — jadwal jadi dulu, pop-up penyusun belakangan:**
- `schedule-workspace.tsx` ditulis ulang: halaman utama SELALU menampilkan papan jadwal jadi (BoardStep) + PageHeader; deret 6 langkah (Pengaturan·Data·Cek·Buat·Edit·Simpan) dihapus
- Belum ada data → kartu kosong "Jadwal TA … belum disusun" + tombol **Mulai Susun Jadwal** (admin) / "Menunggu admin" (non-admin); data terisi tapi belum dibuat → pita amber "Buat Jadwal Sekarang"
- `setup-dialog.tsx` (baru): pop-up penyusun 3 langkah **Waktu Sekolah → Data Jadwal → Buat Jadwal** dengan stepper klik + navigasi Kembali/Lanjut/Lihat Jadwal; draf tetap auto-save; tutup kapan saja
- Bilah alat: pilih periode, status simpan, salin periode lain (saat kosong), **Ubah Jadwal** (buka langkah Data), ekspor **Excel/PDF** (muncul saat ada jadwal), **Versi Jadwal** (dialog simpan/muat/hapus versi) — save-step.tsx dipecah jadi ExportButtons + VersionsPanel

**2. Satu pintu mapel — `subjects-manager.tsx` (tab pertama Data Jadwal):**
- Mode **Sekolah (template)**: tambah/rename mapel, kelompok Wajib/Mulok, kotak nomor urut, toggle kelas default 1–6, keluar dari template (nilai tak pernah terhapus)
- Mode **Rombel tertentu**: pilih kelas → urut khusus rombel, keluarkan dari kelas, aktifkan mapel template lewat chip "+ nama"
- `buku-induk/ringkasan.tsx`: kartu "Mata Pelajaran" + 3 dialog mapel + seluruh state/mutasi mapel DIHAPUS; grid per-kelas jadi lebar penuh; kartu petunjuk "mapel dikelola di Jadwal Pelajaran" (tombol disembunyikan untuk guru)
- `grades-workspace.tsx` + `input-quick.tsx`: tombol **Kelola Mapel** (mode tabel & input cepat), ManageSubjectsDialog, deleteSubjectMutation dihapus; empty state "Belum ada mata pelajaran" kini mengarah ke modul Jadwal Pelajaran (guru: hubungi admin); dialog hapus tinggal varian TP
- API `/subjects` tidak berubah; hanya pesan galat & komentar kini menyebut "modul Jadwal Pelajaran" (bukan Buku Induk/menu Nilai)

**3. Surat Sekolah — nomor urut drag & drop:**
- `number-template-input.tsx` ditulis ulang: kotak nomor merah kini `draggable` (ikon grip, cursor-grab/grabbing); kotak teks kiri/kanan jadi drop-zone dengan sorotan rose saat ditarik
- Kursor presisi: caretRangeFromPoint / caretPositionFromPoint + fallback pengukuran teks via canvas (binary-search offset) karena caretRangeFromPoint di beberapa Chrome mengembalikan node induk untuk <input>
- Tombol "Pindahkan nomor urut ke kursor" DIHAPUS → diganti hint "Tarik kotak ⋮ 001 untuk meletakkannya di antara teks"; tombol "+ Nomor urut" tetap saat format belum memuat {NOMOR}; token {BULAN}/{ROMAWI}/{TAHUN} tetap disisip di kursor

**4. Pengaturan — ramping:**
- Tombol **Ekspor/Impor Profil Sekolah** (DataTransfer) dihapus dari header
- Seksi 2 jadi "Tahun Ajaran" (TA + semester saja) + catatan penunjuk ke modul PPDB; YearForm/ppdbOpen/ppdbYear/ppdbAnnounce & Switch dihapus dari settings-workspace

**5. PPDB — punya pengaturan sendiri:**
- `ppdb-workspace.tsx`: kartu **Pengaturan PPDB** (switch PPDB Dibuka/Ditutup, tahun ajaran penerimaan, teks pengumuman, tombol Simpan + status dirty) di atas statistik; hanya untuk non-guru (PATCH /settings tetap menolak guru server-side)
- Baris banner lama "Buka/tutup pendaftaran dapat diatur di Pengaturan…" dihapus; saat ditutup banner publik otomatis hilang (perilaku GET /settings & halaman publik tidak berubah)

**Quality gates:** `eslint` 0 error 0 warning; `tsc --noEmit` tanpa error baru (sisa = baseline pra-revisi); dev.log hanya 200.

**E2E (agent-browser, admin, desktop 1440×900 + mobile 390×844):**
- Jadwal: empty CTA → pop-up → preset SD 35′ + 5 hari → tab Mata Pelajaran: tambah "Bahasa Sunda" (Mulok, urut 6) → mode Rombel Kelas 1A: keluarkan → chip muncul → aktifkan kembali ("Semua mapel template sudah dipakai"); Mapel & JP: "Isi dari mapel rombel" memuat 6 mapel termasuk Bahasa Sunda → JP 5/6/4/3/2/2 → Buat jadwal → "Semua JP terpasang tanpa melanggar aturan wajib" → Lihat Jadwal → papan kelas 1A lengkap (Upacara 07:00, Matematika Yusuf Bahtiar 09:00–10:10, dst.), ekspor Excel/PDF + Versi muncul
- Buku Induk: tanpa UI mapel (0 kemunculan "Tambah Mata Pelajaran"), kartu petunjuk + tombol Buka Jadwal Pelajaran tampil
- Nilai: 0 kemunculan "Kelola Mapel"; TP panel & pemilih mapel tetap jalan
- Surat: "Tulis sendiri" → chip 001 ditarik ke tengah teks kiri → mendarat persis di antara "SDN3" dan "-{TAHUN}"; diseret ke kotak kanan → hasil "421.2//SDN3-2026" + {NOMOR}; surat tersimpan dgn nomor "421.2//SDN3-2026001" lalu dihapus (bersih)
- Pengaturan: tanpa Ekspor/Impor & tanpa switch PPDB; seksi "Tahun Ajaran" + catatan penunjuk
- PPDB: switch matikan → Simpan → "Pengaturan PPDB tersimpan" & banner hilang → nyalakan → field tahun+pengumuman muncul → Simpan → banner kembali
- Mobile 390px: modul jadwal & pop-up penyusun tanpa overflow horizontal
