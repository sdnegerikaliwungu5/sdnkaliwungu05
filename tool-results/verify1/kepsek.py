#!/usr/bin/env python3
"""VERIFY-1b — kepsek role label end-to-end (create temp account -> verify -> delete)."""
import json, re, traceback
from playwright.sync_api import sync_playwright
import e2e as E

KEPSEK = ("kepsek.uji@sdn3bandung.sch.id", "kepsek12345")

def create_kepsek(page):
    E.goto_settings(page)
    sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
    sec.get_by_role("button", name="Tambah Akun").click()
    page.wait_for_selector("[role=dialog]", state="visible", timeout=10000)
    page.wait_for_timeout(600)
    dlg = page.locator("[role=dialog]")
    dlg.locator('input[placeholder="cth. Ratna Juwita"]').fill("Kepsek Uji")
    dlg.locator('input[placeholder="guru@sdn3bandung.sch.id"]').fill(KEPSEK[0])
    dlg.locator('input[placeholder="cth. Guru Kelas 2A"]').fill("Kepala Sekolah")
    dlg.locator('input[placeholder="08xxxxxxxxxx"]').fill("081211100011")
    dlg.locator('input[placeholder="minimal 6 karakter"]').fill(KEPSEK[1])
    # role select -> Kepala Sekolah
    dlg.locator("button[role=combobox]").first.click()
    page.wait_for_timeout(400)
    page.get_by_role("option", name="Kepala Sekolah").click()
    page.wait_for_timeout(300)
    E.shot(page, "k1-create-kepsek-dialog.png")
    dlg.get_by_role("button", name="Buat Akun").click()
    page.wait_for_timeout(2000)

def delete_kepsek(page):
    E.goto_settings(page)
    sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
    row = sec.locator("li").filter(has_text="kepsek.uji@sdn3bandung.sch.id").first
    row.locator('button[title="Hapus akun"]').click()
    page.wait_for_timeout(600)
    confirm = page.get_by_role("button", name="Ya, hapus")
    confirm.click()
    page.wait_for_timeout(2000)

with sync_playwright() as pw:
    browser = pw.chromium.launch()

    # admin creates temp kepsek account
    ctx, page, tap = E.new_page(browser)
    try:
        E.log("\n== K1: admin creates temp kepsek account ==")
        E.ui_login(page, *E.ADMIN)
        create_kepsek(page)
        sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
        row = sec.locator("li").filter(has_text="kepsek.uji@sdn3bandung.sch.id")
        exists = row.count() > 0
        badge = row.first.locator("span.rounded-full").first.inner_text() if exists else ""
        E.log(f"    role badge text: '{badge}'")
        E.check("K1", "kepsek account created", exists)
        E.check("K1", "row badge shows 'Kepala Sekolah' (not 'Kepsek')",
                badge.strip() == "Kepala Sekolah", f"badge='{badge}'")
        E.shot(page, "k1-accounts-with-kepsek.png")
    except Exception:
        E.log("K1 create ERROR:\n" + traceback.format_exc())
    finally:
        ctx.close()

    # login as kepsek -> settings
    try:
        ctx, page, tap = E.new_page(browser)
        E.log("\n== K2: login as kepsek -> Pengaturan ==")
        E.ui_login(page, *KEPSEK)
        mods = E.sidebar_modules(page)
        E.log(f"    sidebar modules for kepsek (as created, 5 default modules): {mods}")
        E.patch_localstorage_add_settings(page)  # grant client-side so settings is reachable
        page.reload()
        page.wait_for_selector("nav button", state="visible", timeout=25000)
        page.wait_for_timeout(1200)
        E.goto_settings(page)
        E.shot(page, "k2-kepsek-settings-desktop.png")
        hs = E.headings(page)
        E.log(f"    headings for kepsek: {hs}")
        prof = page.locator('section:has(h2:text("Profil Saya"))').first
        role_val = prof.evaluate(
            "el => [...el.querySelectorAll('input')].map(i => i.value).find(v => ['Guru','Admin Sekolah','Operator Sekolah','Kepala Sekolah','kepsek'].includes(v))")
        E.check("K2", "kepsek Profil Saya role label shows 'Kepala Sekolah'", role_val == "Kepala Sekolah", f"got: '{role_val}'")
        E.log(f"    kepsek sections: {hs}")
        E.report_console("K2", tap, "kepsek settings")
    except Exception:
        E.log("K2 ERROR:\n" + traceback.format_exc())
    finally:
        ctx.close()

    # admin deletes temp account
    try:
        ctx, page, tap = E.new_page(browser)
        E.log("\n== K3: admin deletes temp kepsek account ==")
        E.ui_login(page, *E.ADMIN)
        delete_kepsek(page)
        sec = page.locator('section:has(h2:text("Akun & Hak Akses"))').first
        gone = sec.locator("li").filter(has_text="kepsek.uji@sdn3bandung.sch.id").count() == 0
        E.check("K3", "temp kepsek account deleted", gone)
        E.shot(page, "k3-accounts-after-delete.png")
    except Exception:
        E.log("K3 delete ERROR:\n" + traceback.format_exc())
    finally:
        ctx.close()
        browser.close()

    E.log("\n== kepsek summary ==")
    for ph in ("K1", "K2", "K3"):
        for name, ok, detail in E.RESULTS.get(ph, []):
            E.log(f"[{ph}] {'PASS' if ok else 'FAIL'} — {name}" + (f" | {detail}" if detail else ""))
