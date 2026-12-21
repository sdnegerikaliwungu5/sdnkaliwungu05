#!/usr/bin/env python3
"""Probe: what's below the footer on guru settings page + 403 request sources."""
import json, re
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
GURU = ("sari@sdn3bandung.sch.id", "lahseko123")

def ui_login(page, email, password):
    page.goto(BASE + "/", wait_until="domcontentloaded")
    page.wait_for_selector("header button", state="visible", timeout=25000)
    page.locator("header").get_by_role("button", name="Masuk", exact=True).first.click()
    page.wait_for_selector("#email", state="visible", timeout=10000)
    page.fill("#email", email); page.fill("#password", password)
    page.locator("form button[type='submit']").click()
    page.wait_for_selector("nav button", state="visible", timeout=25000)
    page.wait_for_timeout(1500)

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="id-ID")
    page = ctx.new_page()
    bad = []
    page.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)

    ui_login(page, *GURU)
    page.evaluate("""() => {
      const raw = localStorage.getItem('lahseko-auth');
      const obj = JSON.parse(raw);
      const u = obj.state.user;
      if (u && Array.isArray(u.allowedModules) && !u.allowedModules.includes('settings')) {
        u.allowedModules.push('settings');
        localStorage.setItem('lahseko-auth', JSON.stringify(obj));
      }
    }""")
    page.reload()
    page.wait_for_selector("nav button", state="visible", timeout=25000)
    page.wait_for_timeout(1000)
    page.locator("button:visible", has_text=re.compile(r"^\s*Pengaturan\s*$")).first.click()
    page.wait_for_selector("main h2", state="visible", timeout=20000)
    page.wait_for_timeout(1500)

    info = page.evaluate("""() => {
      const de = document.documentElement;
      const f = document.querySelector('footer');
      const fbottom = f ? f.getBoundingClientRect().bottom : 0;
      const out = { docH: de.scrollHeight, scrollW: de.scrollWidth, footerBottom: fbottom, below: [] };
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom > fbottom + 40 && r.height > 0) {
          const cls = (typeof el.className === 'string' ? el.className : '').slice(0, 100);
          out.below.push({tag: el.tagName, id: el.id, cls, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), pos: getComputedStyle(el).position, display: getComputedStyle(el).display, childN: el.children.length});
        }
      });
      // body direct children
      out.bodyChildren = [...document.body.children].map(el => {
        const r = el.getBoundingClientRect();
        return {tag: el.tagName, cls: (typeof el.className === 'string' ? el.className : '').slice(0, 60), top: Math.round(r.top), bottom: Math.round(r.bottom)};
      });
      return out;
    }""")
    print(json.dumps(info, indent=1)[:4000])
    print("\n4xx/5xx responses:")
    for s, u in bad: print(f"  {s} {u}")
    ctx.close()
    browser.close()
