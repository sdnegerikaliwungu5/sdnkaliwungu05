#!/usr/bin/env python3
"""Standalone re-run of Phase 5 (mobile 375x812, guru settings)."""
import json
from playwright.sync_api import sync_playwright
import e2e as E

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    ctx, page, tap = E.new_page(browser, 375, 812)
    try:
        E.log("\n== PHASE 5 (re-run): mobile 375x812 — guru settings ==")
        E.ui_login(page, *E.GURU)
        E.patch_localstorage_add_settings(page)
        page.reload()
        page.wait_for_selector("nav.fixed button", state="visible", timeout=25000)
        page.wait_for_timeout(1200)
        E.goto_settings(page)
        E.shot(page, "p5-guru-settings-mobile.png")
        hs = E.headings(page)
        E.log(f"    headings for guru (mobile): {hs}")
        E.check("P5", "mobile: guru sections render", "Tentang Lahseko" in " ".join(hs), f"{hs}")
        E.report_console("P5", tap, "guru mobile")
        E.analyze_layout(page, "P5", "guru-mobile")
        E.shot(page, "p5-guru-settings-mobile-full.png")
    except Exception:
        E.log("PHASE 5 ERROR:\n" + __import__("traceback").format_exc())
        E.report_console("P5", tap, "guru mobile (error)")
    finally:
        ctx.close()
        browser.close()
    E.log("\n== PHASE 5 summary ==")
    for name, ok, detail in E.RESULTS.get("P5", []):
        E.log(f"{'PASS' if ok else 'FAIL'} — {name}" + (f" | {detail}" if detail else ""))
