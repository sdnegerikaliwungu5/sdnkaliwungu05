#!/usr/bin/env python3
"""VERIFY-1 — Browser E2E: settings page gating for guru vs admin (Lahseko)."""
import json, re, sys, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
OUT = Path("/home/z/my-project/tool-results/verify1")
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
    if page.evaluate("() => innerWidth < 768"):
        page.wait_for_selector('button[aria-label="Buka menu navigasi"]', state="visible", timeout=25000)
        page.locator('button[aria-label="Buka menu navigasi"]').first.click()
        page.wait_for_timeout(700)
        page.locator("button:visible", has_text=re.compile(r"^\s*Masuk\s*$")).first.click()
    else:
        page.wait_for_selector("header button", state="visible", timeout=25000)
        page.locator("header").get_by_role("button", name="Masuk", exact=True).first.click()
    page.wait_for_selector("#email", state="visible", timeout=10000)
    page.fill("#email", email)
    page.fill("#password", password)
    page.locator("form button[type='submit']").click()
    if page.evaluate("() => innerWidth < 1024"):
        page.wait_for_selector("nav.fixed button", state="visible", timeout=25000)
    else:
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
    """Click module in sidebar (desktop) or via drawer (mobile)."""
    if page.evaluate("() => innerWidth < 1024"):
        page.get_by_role("button", name="Lainnya", exact=True).click()
        page.wait_for_timeout(700)
    page.locator("button:visible", has_text=re.compile(r"^\s*" + name + r"\s*$")).first.click()

def goto_settings(page, timeout=25000):
    open_module(page, "Pengaturan")
    page.wait_for_selector("main h2", state="visible", timeout=timeout)
    page.wait_for_timeout(1400)  # let data + animations settle

def headings(page):
    return page.eval_on_selector_all(
        "main h2",
        "els => els.map(e => e.innerText.replace(/\\s+/g, ' ').trim()).filter(t => t)")

def main_text(page):
    return page.evaluate("() => { const m = document.querySelector('main'); return m ? m.innerText : ''; }")

def layout_metrics(page):
    return page.evaluate("""() => {
      const de = document.documentElement;
      const f = document.querySelector('footer');
      const m = document.querySelector('main');
      const bn = [...document.querySelectorAll('nav')].find(n => getComputedStyle(n).position === 'fixed' && getComputedStyle(n).bottom === '0px');
      const sy = window.scrollY;
      const r = el => { const x = el.getBoundingClientRect(); return {top: Math.round(x.top + sy), bottom: Math.round(x.bottom + sy), h: Math.round(x.height), vtop: Math.round(x.top), vbottom: Math.round(x.bottom)}; };
      return { viewport: {w: innerWidth, h: innerHeight}, scrollY: sy, docH: de.scrollHeight, scrollW: de.scrollWidth,
        footer: f ? Object.assign(r(f), {visible: f.getClientRects().length > 0}) : null,
        main: m ? r(m) : null,
        bottomNav: bn ? r(bn) : null };
    }""")

def analyze_layout(page, phase, tag):
    m = layout_metrics(page)
    log(f"    layout[{tag}]: {json.dumps(m)}")
    vw, vh = m["viewport"]["w"], m["viewport"]["h"]
    check(phase, f"[{tag}] no horizontal overflow", m["scrollW"] <= vw + 1, f"scrollW={m['scrollW']} vw={vw}")
    if vw >= 1024:  # desktop: footer must be visible & pinned to document bottom
        f = m["footer"]
        check(phase, f"[{tag}] footer visible", bool(f and f["visible"]))
        if f and f["visible"]:
            if m["docH"] <= vh + 1:
                check(phase, f"[{tag}] footer pinned to viewport bottom (short page, no floating gap)",
                      f["bottom"] >= vh - 2 and f["bottom"] <= vh + 2, f"footer.bottom={f['bottom']} vh={vh}")
            else:
                check(phase, f"[{tag}] footer at document bottom", abs(f["bottom"] - m["docH"]) <= 2,
                      f"footer.bottom={f['bottom']} docH={m['docH']}")
            if m["main"]:
                check(phase, f"[{tag}] footer no overlap with content", m["main"]["bottom"] <= f["top"] + 1,
                      f"main.bottom={m['main']['bottom']} footer.top={f['top']}")
    else:  # mobile: footer hidden, bottom-nav present
        check(phase, f"[{tag}] desktop footer hidden on mobile", not (m["footer"] and m["footer"]["visible"]))
        if m["bottomNav"] and m["main"]:
            check(phase, f"[{tag}] bottom-nav present & main content area clears it",
                  m["main"]["bottom"] <= m["bottomNav"]["top"] + 1 or m["docH"] > vh,
                  f"main.bottom={m['main']['bottom']} nav.top={m['bottomNav']['top']} docH={m['docH']}")
    return m

FORBIDDEN = ["Profil Sekolah", "Tahun Ajaran", "Lanjut ke Tahun Ajaran", "Kop Surat", "Akun & Hak Akses", "Tambah Akun", "NPSN"]

def patch_localstorage_add_settings(page):
    page.evaluate("""() => {
      const raw = localStorage.getItem('lahseko-auth');
      const obj = JSON.parse(raw);
      const u = obj.state.user;
      if (u && Array.isArray(u.allowedModules) && !u.allowedModules.includes('settings')) {
        u.allowedModules.push('settings');
        localStorage.setItem('lahseko-auth', JSON.stringify(obj));
      }
    }""")

def verify_guru_settings(page, phase):
    hs = headings(page)
    log(f"    headings for guru: {hs}")
    check(phase, "settings page renders (no blank/error screen)", len(hs) > 0, f"headings={hs}")
    exp = ["Menu Bawah (Ponsel)", "Profil Saya", "Tentang Lahseko"]
    check(phase, "guru: exactly 3 sections, correct order", hs == exp, f"expected {exp}, got {hs}")
    txt = main_text(page)
    hits = [f for f in FORBIDDEN if f in txt]
    check(phase, "guru: forbidden sections absent from page text", not hits, f"found: {hits}")

    # --- Menu Bawah chip interactivity ---
    try:
        sec = page.locator('section:has(h2:text("Menu Bawah (Ponsel)"))').first
        chips = sec.locator("button[aria-pressed]")
        n = chips.count()
        check(phase, "Menu Bawah picker chips present", n > 0, f"{n} chips")
        target = None
        for i in range(n):
            if chips.nth(i).get_attribute("aria-pressed") == "true":
                target = chips.nth(i); break
        if target is None:
            target = chips.first
        b4 = target.get_attribute("aria-pressed")
        tname = target.inner_text().replace("\n", " ")
        target.click(); page.wait_for_timeout(400)
        af = target.get_attribute("aria-pressed")
        save_btn = sec.get_by_role("button", name="Simpan Menu Bawah")
        save_on = save_btn.is_enabled()
        target.click(); page.wait_for_timeout(400)
        rv = target.get_attribute("aria-pressed")
        check(phase, f"Menu Bawah chip toggles (aria-pressed {b4} -> {af})", b4 != af, f"chip: {tname}")
        check(phase, "Menu Bawah 'Simpan Menu Bawah' enables when dirty", save_on)
        check(phase, "Menu Bawah chip toggles back (state restored)", rv == b4, f"reverted to {rv}")
    except Exception as e:
        check(phase, "Menu Bawah interactivity", False, repr(e))

    # --- Profil Saya ---
    try:
        prof = page.locator('section:has(h2:text("Profil Saya"))').first
        info = prof.evaluate(
            "el => [...el.querySelectorAll('input')].map(i => ({ph: i.placeholder, disabled: i.disabled, value: i.value}))")
        log(f"    Profil Saya inputs: {json.dumps(info, ensure_ascii=False)}")
        email_i = next((i for i in info if "@" in (i["value"] or "")), None)
        role_i = next((i for i in info if (i["value"] or "") in ("Guru", "Admin Sekolah", "Operator Sekolah", "Kepala Sekolah")), None)
        check(phase, "email locked (disabled)", bool(email_i and email_i["disabled"] and email_i["value"] == GURU[0]),
              f"{email_i}")
        check(phase, "role locked & shows 'Guru'", bool(role_i and role_i["disabled"] and role_i["value"] == "Guru"), f"{role_i}")
        name_input = prof.locator('input[placeholder="Nama Anda"]')
        orig = name_input.input_value()
        check(phase, "Nama field present", bool(orig), f"original name='{orig}'")
        name_input.click(); name_input.press_sequentially("X"); page.wait_for_timeout(300)
        save = prof.get_by_role("button", name="Simpan", exact=True)
        on = save.is_enabled()
        name_input.fill(orig); page.wait_for_timeout(300)
        off = save.is_enabled()
        check(phase, "Nama editable + 'Simpan' enables on dirty (NOT clicked)", on and not off,
              f"save enabled after edit={on}, after revert={off}")
    except Exception as e:
        check(phase, "Profil Saya checks", False, repr(e))
    return hs

def verify_admin_settings(page, phase):
    hs = headings(page)
    log(f"    headings for admin: {hs}")
    exp = ["Profil Sekolah", "Tahun Ajaran & PPDB", "Lanjut ke Tahun Ajaran Berikutnya",
           "Akun & Hak Akses", "Kop Surat Sekolah", "Menu Bawah (Ponsel)", "Profil Saya", "Tentang Lahseko"]
    ok = len(hs) == 8 and all(h.startswith(e) for h, e in zip(hs, exp))
    check(phase, "admin: all 8 sections in expected order", ok, f"expected {exp}, got {hs}")
    return hs

def report_console(phase, tap, label):
    errs = list(tap.errors)
    # 'Failed to load resource ... 403' lines are network logs of EXPECTED api gating
    net403 = [e for e in errs if "403" in e and "Failed to load resource" in e]
    js_errs = [e for e in errs if e not in net403]
    log(f"    console errors [{label}]: {json.dumps(errs, ensure_ascii=False) if errs else 'none'}")
    log(f"    http >=400 [{label}]: {json.dumps(tap.http4xx) if tap.http4xx else 'none'}")
    log(f"    pageerrors [{label}]: {json.dumps(tap.pageerrors, ensure_ascii=False) if tap.pageerrors else 'none'}")
    if net403:
        log(f"    (note: {len(net403)} console line(s) are network 403 logs from expected API gating: {tap.http4xx})")
    check(phase, f"no unexpected console/JS errors [{label}]", not js_errs and not tap.pageerrors,
          f"js_errors={js_errs[:3]} pageerrors={tap.pageerrors[:2]}")
    tap.reset()

# ══════════════════════════════════════════════════════════════════
def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()

        # ───────── PHASE 1: guru, real seeded state ─────────
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 1: guru (sari) — real seeded state ==")
            ui_login(page, *GURU)
            mods = sidebar_modules(page)
            log(f"    sidebar modules for guru: {mods}")
            has_settings = "Pengaturan" in mods
            check("P1", "login as guru OK (dashboard visible)", "Dashboard" in mods, f"modules={mods}")
            check("P1", "sidebar shows 'Pengaturan' for guru", has_settings, f"sidebar={mods}")
            shot(page, "p1-guru-sidebar.png")
            if not has_settings:
                page.locator('button[aria-label="Menu pengguna"]').click()
                page.wait_for_timeout(600)
                page.get_by_role("menuitem", name="Profil & Pengaturan").click()
                page.wait_for_timeout(2500)  # guard should bounce back if no access
                am = active_module(page)
                shot(page, "p1-guru-usermenu-bounce.png")
                check("P1", "user-menu 'Profil & Pengaturan' opens settings", am == "Pengaturan",
                      f"landed on: {am} (access-guard redirected)")
        except Exception:
            log("PHASE 1 ERROR:\n" + traceback.format_exc())
        finally:
            report_console("P1", tap, "guru real state")
            ctx.close()

        # ───────── PHASE 2: guru, session patched with settings access (no DB change) ─────────
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 2: guru — session patched (allowedModules += 'settings', client-side only) ==")
            ui_login(page, *GURU)
            patch_localstorage_add_settings(page)
            page.reload()
            page.wait_for_selector("nav button", state="visible", timeout=25000)
            page.wait_for_timeout(1200)
            mods = sidebar_modules(page)
            check("P2", "sidebar now shows 'Pengaturan'", "Pengaturan" in mods, f"sidebar={mods}")
            goto_settings(page)
            shot(page, "p2-guru-settings-desktop.png")
            verify_guru_settings(page, "P2")
            report_console("P2", tap, "guru settings")
            analyze_layout(page, "P2", "guru-desktop")
            shot(page, "p2-guru-settings-desktop-full.png")
        except Exception:
            log("PHASE 2 ERROR:\n" + traceback.format_exc())
            report_console("P2", tap, "guru settings (error)")
        finally:
            ctx.close()

        # ───────── PHASE 3: admin ─────────
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 3: admin (hendra) ==")
            ui_login(page, *ADMIN)
            mods = sidebar_modules(page)
            check("P3", "login as admin OK", len(mods) >= 10, f"{len(mods)} modules: {mods}")
            goto_settings(page)
            shot(page, "p3-admin-settings-desktop.png")
            verify_admin_settings(page, "P3")
            # capture accounts list (for kepsek label check)
            try:
                sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
                rows = sec.locator("li").all_inner_texts()
                log("    accounts list:")
                for r in rows: log(f"      {r.replace(chr(10), ' | ')[:140]}")
                shot(page, "p3-admin-accounts.png")
                kepsek_rows = [r for r in rows if "kepsek" in r.lower() or "Kepala Sekolah" in r or "Kepsek" in r]
                if kepsek_rows:
                    check("P3", "kepsek account label shows 'Kepala Sekolah' (not 'Kepsek')",
                          all("Kepala Sekolah" in r and not re.search(r"\bKepsek\b", r) for r in kepsek_rows),
                          f"{kepsek_rows}")
                else:
                    log("    (no kepsek account exists — label fix verified at code level only)")
            except Exception as e:
                log(f"    accounts capture error: {e}")
            report_console("P3", tap, "admin settings")
            analyze_layout(page, "P3", "admin-desktop")
        except Exception:
            log("PHASE 3 ERROR:\n" + traceback.format_exc())
            report_console("P3", tap, "admin settings (error)")
        finally:
            ctx.close()

        # ───────── PHASE 4: grant settings to guru via admin UI (real E2E), verify, restore ─────────
        granted = False
        ctx, page, tap = new_page(browser)
        try:
            log("\n== PHASE 4: grant 'Pengaturan' to sari via admin UI -> real guru flow -> restore ==")
            ui_login(page, *ADMIN)
            goto_settings(page)
            sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
            row = sec.locator("li").filter(has_text="sari@sdn3bandung.sch.id").first
            edit_btn = row.locator('button[title="Edit akun & hak akses"]')
            if edit_btn.count() == 0:
                edit_btn = page.locator('button[title="Edit akun & hak akses"]').first
            edit_btn.first.click()
            page.wait_for_selector("[role=dialog]", state="visible", timeout=10000)
            page.wait_for_timeout(700)
            dlg = page.locator("[role=dialog]")
            dlg.locator("label").filter(has_text=re.compile(r"^\s*Pengaturan\s*$")).first.click()
            page.wait_for_timeout(400)
            shot(page, "p4-grant-dialog.png")
            dlg.get_by_role("button", name="Simpan Perubahan").click()
            page.wait_for_timeout(1800)
            granted = True
            log("    granted: Pengaturan module -> sari (via Akun & Hak Akses edit dialog)")
        except Exception:
            log("PHASE 4 grant ERROR:\n" + traceback.format_exc())
        finally:
            ctx.close()

        if granted:
            ctx, page, tap = new_page(browser)
            try:
                log("  -- guru (sari) real flow after grant --")
                ui_login(page, *GURU)
                mods = sidebar_modules(page)
                check("P4", "sidebar shows 'Pengaturan' for guru (after grant)", "Pengaturan" in mods, f"sidebar={mods}")
                goto_settings(page)
                shot(page, "p4-guru-settings-desktop.png")
                verify_guru_settings(page, "P4")
                report_console("P4", tap, "guru settings (real)")
                analyze_layout(page, "P4", "guru-desktop-after-grant")
            except Exception:
                log("PHASE 4 guru ERROR:\n" + traceback.format_exc())
                report_console("P4", tap, "guru settings (error)")
            finally:
                ctx.close()

            # restore: admin unchecks Pengaturan for sari
            ctx, page, tap = new_page(browser)
            try:
                log("  -- restore: remove 'Pengaturan' from sari --")
                ui_login(page, *ADMIN)
                goto_settings(page)
                sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
                row = sec.locator("li").filter(has_text="sari@sdn3bandung.sch.id").first
                edit_btn = row.locator('button[title="Edit akun & hak akses"]')
                if edit_btn.count() == 0:
                    edit_btn = page.locator('button[title="Edit akun & hak akses"]').first
                edit_btn.first.click()
                page.wait_for_selector("[role=dialog]", state="visible", timeout=10000)
                page.wait_for_timeout(700)
                dlg = page.locator("[role=dialog]")
                dlg.locator("label").filter(has_text=re.compile(r"^\s*Pengaturan\s*$")).first.click()
                page.wait_for_timeout(400)
                dlg.get_by_role("button", name="Simpan Perubahan").click()
                page.wait_for_timeout(1800)
                log("    restored: Pengaturan module removed from sari")
            except Exception:
                log("PHASE 4 restore ERROR:\n" + traceback.format_exc())
            finally:
                ctx.close()

        # ───────── PHASE 5: mobile viewport 375px (guru settings) ─────────
        ctx, page, tap = new_page(browser, 375, 812)
        try:
            log("\n== PHASE 5: mobile 375x812 — guru settings ==")
            ui_login(page, *GURU)
            patch_localstorage_add_settings(page)  # keep guru reachable in this env
            page.reload()
            if page.evaluate("() => innerWidth < 1024"):
                page.wait_for_selector("nav.fixed button", state="visible", timeout=25000)
            else:
                page.wait_for_selector("nav button", state="visible", timeout=25000)
            page.wait_for_timeout(1200)
            goto_settings(page)
            shot(page, "p5-guru-settings-mobile.png")
            hs = headings(page)
            check("P5", "mobile: guru sections render", "Tentang Lahseko" in " ".join(hs), f"{hs}")
            report_console("P5", tap, "guru mobile")
            analyze_layout(page, "P5", "guru-mobile")
        except Exception:
            log("PHASE 5 ERROR:\n" + traceback.format_exc())
            report_console("P5", tap, "guru mobile (error)")
        finally:
            ctx.close()

        browser.close()

    # ── summary ──
    log("\n================ SUMMARY ================")
    total = fails = 0
    for phase, items in RESULTS.items():
        f = [i for i in items if not i[1]]
        total += len(items); fails += len(f)
        log(f"{phase}: {len(items) - len(f)}/{len(items)} passed" + (f" — FAILED: {[i[0] for i in f]}" if f else ""))
    log(f"TOTAL: {total - fails}/{total} passed, {fails} failed")
    (OUT / "report.txt").write_text("\n".join(LINES), encoding="utf-8")

if __name__ == "__main__":
    main()
