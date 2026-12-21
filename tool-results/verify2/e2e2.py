#!/usr/bin/env python3
"""VERIFY-2 — focused re-verification after IMPL-2: settings always accessible + quiet UserAccounts query."""
import json, re, sys, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
OUT = Path("/home/z/my-project/tool-results/verify2")
OUT.mkdir(parents=True, exist_ok=True)

GURU = ("sari@sdn3bandung.sch.id", "lahseko123")
ADMIN = ("admin@sdn3bandung.sch.id", "admin123")

LINES, RESULTS = [], {}

def log(msg=""):
    print(msg, flush=True); LINES.append(msg)

def check(phase, name, ok, detail=""):
    log(f"[{phase}] {'PASS' if ok else 'FAIL'} — {name}" + (f" | {detail}" if detail else ""))
    RESULTS.setdefault(phase, []).append((name, bool(ok), detail))
    return ok

def shot(page, name):
    p = OUT / name
    try:
        page.screenshot(path=str(p), full_page=True)
        log(f"    screenshot: {p}")
    except Exception as e:
        log(f"    screenshot FAILED {name}: {e}")

class Tap:
    def __init__(self, page):
        self.errors, self.pageerrors, self.http4xx = [], [], []
        page.on("console", self._c)
        page.on("pageerror", self._p)
        page.on("response", self._r)
    def _c(self, m):
        if m.type == "error": self.errors.append(m.text[:400])
    def _p(self, e): self.pageerrors.append(str(e)[:400])
    def _r(self, r):
        if r.status >= 400:
            try: self.http4xx.append(f"{r.status} {r.url.replace(BASE, '')}")
            except Exception: pass
    def reset(self): self.errors.clear(); self.pageerrors.clear(); self.http4xx.clear()

def new_page(browser, w=1440, h=900):
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale="id-ID")
    page = ctx.new_page()
    return ctx, page, Tap(page)

def ui_login(page, email, password):
    page.goto(BASE + "/", wait_until="domcontentloaded")
    page.wait_for_selector("header button", state="visible", timeout=25000)
    page.locator("header").get_by_role("button", name="Masuk", exact=True).first.click()
    page.wait_for_selector("#email", state="visible", timeout=10000)
    page.fill("#email", email)
    page.fill("#password", password)
    page.locator("form button[type='submit']").click()
    page.wait_for_selector("nav button", state="visible", timeout=25000)
    page.wait_for_timeout(1500)

def sidebar_modules(page):
    return page.eval_on_selector_all(
        "nav button",
        "els => els.filter(e => e.getClientRects().length > 0).map(e => e.innerText.trim())")

def active_module(page):
    return page.evaluate(
        "() => { const b = [...document.querySelectorAll('nav button')].find(x => x.className.includes('bg-brand-50') && x.getClientRects().length > 0); return b ? b.innerText.trim() : null; }")

def open_module(page, name):
    page.locator("button:visible", has_text=re.compile(r"^\s*" + name + r"\s*$")).first.click()

def goto_settings(page, timeout=25000):
    open_module(page, "Pengaturan")
    page.wait_for_selector("main h2", state="visible", timeout=timeout)
    page.wait_for_timeout(1600)  # let queries/animations settle (incl. any would-be /api/users fetch)

def headings(page):
    return page.eval_on_selector_all(
        "main h2",
        "els => els.map(e => e.innerText.replace(/\\s+/g, ' ').trim()).filter(t => t)")

def main_text(page):
    return page.evaluate("() => { const m = document.querySelector('main'); return m ? m.innerText : ''; }")

FORBIDDEN = ["Profil Sekolah", "Tahun Ajaran", "Lanjut ke Tahun Ajaran", "Kop Surat", "Akun & Hak Akses", "Tambah Akun", "NPSN"]

def report_console(phase, tap, label):
    errs = list(tap.errors)
    net403 = [e for e in errs if "403" in e and "Failed to load resource" in e]
    js_errs = [e for e in errs if e not in net403]
    log(f"    console errors [{label}]: {json.dumps(errs, ensure_ascii=False) if errs else 'none'}")
    log(f"    http >=400 [{label}]: {json.dumps(tap.http4xx) if tap.http4xx else 'none'}")
    log(f"    pageerrors [{label}]: {json.dumps(tap.pageerrors, ensure_ascii=False) if tap.pageerrors else 'none'}")
    if net403:
        log(f"    (note: {len(net403)} network-403 console lines: {tap.http4xx})")
    check(phase, f"no unexpected console/JS errors [{label}]", not js_errs and not tap.pageerrors,
          f"js_errors={js_errs[:3]} pageerrors={tap.pageerrors[:2]}")
    tap.reset()

def verify_guru_settings(page, phase):
    hs = headings(page)
    log(f"    headings for guru: {hs}")
    check(phase, "settings page renders", len(hs) > 0, f"headings={hs}")
    exp = ["Menu Bawah (Ponsel)", "Profil Saya", "Tentang Lahseko"]
    check(phase, "guru: exactly 3 sections, correct order", hs == exp, f"expected {exp}, got {hs}")
    txt = main_text(page)
    hits = [f for f in FORBIDDEN if f in txt]
    check(phase, "guru: forbidden sections absent from page text", not hits, f"found: {hits}")
    return hs

def verify_admin_settings(page, phase):
    hs = headings(page)
    log(f"    headings for admin: {hs}")
    exp = ["Profil Sekolah", "Tahun Ajaran & PPDB", "Lanjut ke Tahun Ajaran Berikutnya",
           "Akun & Hak Akses", "Kop Surat Sekolah", "Menu Bawah (Ponsel)", "Profil Saya", "Tentang Lahseko"]
    ok = len(hs) == 8 and all(h.startswith(e) for h, e in zip(hs, exp))
    check(phase, "admin: all 8 sections in expected order", ok, f"expected {exp}, got {hs}")
    return hs

def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()

        # ── PHASE 1: guru, real seeded state (NO localStorage patch — must work out of the box) ──
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 1: guru (sari) — real seeded state, no patch ==")
            ui_login(page, *GURU)
            mods = sidebar_modules(page)
            log(f"    sidebar modules for guru: {mods}")
            check("P1", "login as guru OK (dashboard visible)", "Dashboard" in mods, f"modules={mods}")
            check("P1", "sidebar shows 'Pengaturan' for guru (seeded whitelist lacks 'settings')",
                  "Pengaturan" in mods, f"sidebar={mods}")
            check("P1", "whitelist still enforced for other modules (no Keuangan/Surat)",
                  "Keuangan" not in mods and "Surat Sekolah" not in mods, f"sidebar={mods}")
            shot(page, "p1-guru-sidebar.png")
        except Exception:
            log("PHASE 1 login ERROR:\n" + traceback.format_exc())
        finally:
            ctx.close()

        # ── PHASE 2: guru settings page + console (incl. /api/users 403 noise check) ──
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 2: guru — open Pengaturan from sidebar ==")
            ui_login(page, *GURU)
            goto_settings(page)
            shot(page, "p2-guru-settings-desktop.png")
            verify_guru_settings(page, "P2")
            # CRITICAL: no GET /api/users 403 anymore
            users403 = [r for r in tap.http4xx if "/api/users" in r]
            check("P2", "no HTTP request to /api/users fails (query disabled for guru)", not users403,
                  f"{users403}")
            check("P2", "no 4xx/5xx http at all on settings page for guru", not tap.http4xx, f"{tap.http4xx}")
            report_console("P2", tap, "guru settings")
        except Exception:
            log("PHASE 2 ERROR:\n" + traceback.format_exc())
            report_console("P2", tap, "guru settings (error)")
        finally:
            ctx.close()

        # ── PHASE 3: guru user-menu "Profil & Pengaturan" entry ──
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 3: guru — user-menu 'Profil & Pengaturan' ==")
            ui_login(page, *GURU)
            page.locator('button[aria-label="Menu pengguna"]').click()
            page.wait_for_timeout(700)
            page.get_by_role("menuitem", name="Profil & Pengaturan").click()
            page.wait_for_timeout(2500)
            am = active_module(page)
            shot(page, "p3-guru-usermenu-settings.png")
            check("P3", "user-menu 'Profil & Pengaturan' lands on Pengaturan (no bounce to Dashboard)",
                  am == "Pengaturan", f"landed on: {am}")
            hs = headings(page)
            check("P3", "via user-menu: guru sees exactly 3 sections",
                  hs == ["Menu Bawah (Ponsel)", "Profil Saya", "Tentang Lahseko"], f"{hs}")
            report_console("P3", tap, "guru user-menu")
        except Exception:
            log("PHASE 3 ERROR:\n" + traceback.format_exc())
            report_console("P3", tap, "guru user-menu (error)")
        finally:
            ctx.close()

        # ── PHASE 4: admin ──
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 4: admin (hendra) ==")
            ui_login(page, *ADMIN)
            mods = sidebar_modules(page)
            log(f"    sidebar modules for admin: {mods}")
            check("P4", "login as admin OK", len(mods) >= 10, f"{len(mods)} modules")
            goto_settings(page)
            shot(page, "p4-admin-settings-desktop.png")
            verify_admin_settings(page, "P4")
            report_console("P4", tap, "admin settings")
        except Exception:
            log("PHASE 4 ERROR:\n" + traceback.format_exc())
            report_console("P4", tap, "admin settings (error)")
        finally:
            ctx.close()

        browser.close()

    log("\n================ SUMMARY ================")
    total = fails = 0
    for phase, items in RESULTS.items():
        f = [i for i in items if not i[1]]
        total += len(items); fails += len(f)
        log(f"{phase}: {len(items) - len(f)}/{len(items)} passed" + (f" — FAILED: {[i[0] for i in f]}" if f else ""))
    log(f"TOTAL: {total - fails}/{total} passed, {fails} failed")
    (OUT / "report.txt").write_text("\n".join(LINES), encoding="utf-8")
    sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
