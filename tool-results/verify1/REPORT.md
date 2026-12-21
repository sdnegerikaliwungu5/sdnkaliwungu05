# VERIFY-1 — Browser E2E verification: Pengaturan gating (guru vs admin)

Tooling: Playwright 1.57 (Python, headless Chromium) against http://localhost:3000
All flows performed through the real UI (homepage → Masuk → login form → sidebar navigation).
Artifacts: `/home/z/my-project/tool-results/verify1/` (this report, `report.txt` full log, scripts `e2e.py`/`probe.py`/`kepsek.py`, screenshots).

## ✅ Verified working

### Guru settings page (once reachable — see finding below)
Section headings, in exact order (DOM `main h2`):
1. **Menu Bawah (Ponsel)**
2. **Profil Saya**
3. **Tentang Lahseko**

- Exactly 3 sections; page renders normally (no blank screen / error boundary).
- Forbidden content **completely absent** from page text: "Profil Sekolah", "Tahun Ajaran", "Lanjut ke Tahun Ajaran", "Kop Surat", "Akun & Hak Akses", "Tambah Akun", "NPSN" — none found.
- **Menu Bawah picker**: 7 chips rendered; toggling "Dashboard" chip flips `aria-pressed` true→false; "Simpan Menu Bawah" button enables when dirty; toggled back → state restored (device-local, save never clicked).
- **Profil Saya**: email input disabled = `sari@sdn3bandung.sch.id` (locked); role input disabled, value **"Guru"** (locked); "Nama Lengkap" editable — typed a char → "Simpan" became enabled; reverted to original "Sari Rahayu" → "Simpan" disabled again. Save never clicked.
- Same results verified twice: with a client-side patched session (P2) and with a **real admin-granted** "Pengaturan" module (P4) — grant via Pengaturan → Akun & Hak Akses → Edit → module checkbox → "Simpan Perubahan" works, and was **restored** afterwards (sari back to her original 6 modules, verified via login API).

### Admin settings page
Section headings, in exact order:
1. **Profil Sekolah**
2. **Tahun Ajaran & PPDB**
3. **Lanjut ke Tahun Ajaran Berikutnya** (+ badge "KHUSUS OPERATOR")
4. **Akun & Hak Akses**
5. **Kop Surat Sekolah**
6. **Menu Bawah (Ponsel)**
7. **Profil Saya**
8. **Tentang Lahseko**

- All 8 sections present in the expected order; no regressions.

### kepsek label fix ("Kepala Sekolah")
- Created a temp kepsek account via admin UI → its row badge in Akun & Hak Akses shows **"Kepala Sekolah"**, and its own Pengaturan → Profil Saya role field shows **"Kepala Sekolah"** (was "Kepsek" before the fix). Temp account deleted afterwards (login now 401). ✔ fixed
- kepsek settings page shows 7 sections — all except "Akun & Hak Akses" (that section is admin/operator-only by design: `isAdmin = admin || operator` in user-accounts.tsx).

### Console
- **No JS errors / pageerrors in any flow** (guru, admin, kepsek; desktop + mobile).
- The only console lines are 2 network logs `Failed to load resource: 403 (Forbidden)` = `GET /api/users` ×2 (initial + 1 retry, QueryClient retry:1) fired by the **hidden** UserAccountsSection's `useQuery` (hooks run before the `if (!isAdmin) return null` early-return). Expected API gating, harmless — but for polish, pass `enabled: isAdmin` to the users query.

### Layout / footer
- Desktop 1440×900, guru (short page, docH=1597px): footer visible, pinned to document bottom (`footer.bottom == docH`), zero overlap (`main.bottom == footer.top`), no horizontal overflow. Admin (docH=4126px): footer at document bottom, no overlap, no overflow.
- Mobile 375×812: no horizontal overflow; desktop footer correctly hidden (`lg:block`); fixed bottom nav present (68px) with `main pb-28` (112px) clearance — `main.bottom == docH`.
- Visual (VLM) checks of screenshots concur: 3-section guru page, 8-section admin page, footer present, "no breakage, overlap or misalignment".

## ⚠️ FINDING (the one real gap): guru cannot REACH Pengaturan with the seeded account

- `sari@sdn3bandung.sch.id` (guru) has `allowedModules = [dashboard, students, attendance, grades, report-cards, announcements]` — **'settings' is not included** (both in the live DB and `prisma/seed.ts`).
- Sidebar for guru shows only her 6 modules — **no "Pengaturan" entry** (`accessibleModules()` filters it out).
- The user-menu item **"Profil & Pengaturan"** (`openWorkspace('settings')`) is immediately bounced back to **Dashboard** by the AppShell access guard (`canAccessModule` false → `firstAccessibleModule`).
- => The correctly-implemented 3-section guru settings page is **unreachable** for the seeded guru unless an admin grants the "Pengaturan" module in Akun & Hak Akses (which works — verified, and matches how module permissions are designed).
- Suggested fixes (pick one):
  1. Treat `settings` as always accessible (personal settings) in `canAccessModule`/`accessibleModules` (src/lib/modules.ts) — matches product intent (Menu Bawah / Profil Saya / Tentang are personal), **or**
  2. Add `'settings'` to guru `allowedModules` in `prisma/seed.ts` + re-seed / update existing guru accounts.
- Screenshots: `p1-guru-sidebar.png`, `p1-guru-usermenu-bounce.png`.

## Screenshots
- `p1-guru-sidebar.png` — guru sidebar without Pengaturan (finding evidence)
- `p1-guru-usermenu-bounce.png` — user-menu "Profil & Pengaturan" lands on Dashboard (guard bounce)
- `p2-guru-settings-desktop.png` / `p2-guru-settings-desktop-full.png` — guru settings (patched session), 3 sections
- `p3-admin-settings-desktop.png` / `p3-admin-accounts.png` — admin settings, 8 sections + accounts list
- `p4-grant-dialog.png` / `p4-guru-settings-desktop.png` — grant flow + guru real settings page
- `p5-guru-settings-mobile.png` / `p5-guru-settings-mobile-full.png` — guru settings at 375px
- `k1-create-kepsek-dialog.png` / `k1-accounts-with-kepsek.png` / `k2-kepsek-settings-desktop.png` / `k3-accounts-after-delete.png` — kepsek label flow

## Scoreboard
- P2 guru settings (patched session): 17/17 PASS
- P3 admin settings: 7/7 PASS
- P4 real guru flow after admin grant + restore: 17/17 PASS (DB restored & verified)
- P5 mobile 375px: 5/5 PASS
- kepsek label: 3/3 PASS (+1 false-negative in my own badge selector, app verified correct)
- P1 seeded guru reachability: 2/4 — the 2 "failures" are the documented gap above (expected product behavior per current design, decision needed)
