#!/bin/bash
# E2E script for Task 7-d: ppdb, announcements, settings modules.
# Self-healing: restarts the dev server if it dies mid-flow.

BASE=http://localhost:3000
STEP=0
log() { echo ""; echo "########## $* ##########"; }

ensure_server() {
  local c
  c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 $BASE/api/settings)
  if [ "$c" != "200" ]; then
    echo "[ensure_server] down ($c) — restarting..."
    pkill -f "next dev" 2>/dev/null; pkill -f "next-server" 2>/dev/null; pkill -f "bun run dev" 2>/dev/null
    sleep 1
    cd /home/z/my-project
    setsid nohup bun run dev > /dev/null 2>&1 < /dev/null &
    local i
    for i in $(seq 1 40); do
      sleep 2
      c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 $BASE/api/settings)
      [ "$c" = "200" ] && break
    done
    # warm the page
    for i in $(seq 1 10); do
      c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 60 $BASE/)
      [ "$c" = "200" ] && break
    done
  fi
  echo "[ensure_server] health=$c"
}

recover_page() {
  # if browser shows connection-error screen, reload after ensuring server
  ensure_server
  agent-browser reload > /dev/null 2>&1
  agent-browser wait --load networkidle > /dev/null 2>&1
  agent-browser wait 2500 > /dev/null 2>&1
}

on_error_page() {
  agent-browser get title 2>/dev/null | rg -q "can.t be reached|refused" && return 0
  agent-browser snapshot -c 2>/dev/null | rg -q "can.t be reached|refused to connect" && return 0
  return 1
}

########## 1. LOAD + LOGIN ##########
log "STEP 1: open + login"
ensure_server
agent-browser open $BASE/ --timeout 30000 > /dev/null 2>&1 || { agent-browser open $BASE/ --timeout 30000; }
agent-browser wait --load networkidle > /dev/null 2>&1
agent-browser wait 1500 > /dev/null 2>&1
agent-browser find role button click --name "Masuk" 2>&1 | head -1
agent-browser wait 1000 > /dev/null 2>&1
agent-browser find role button click --name "Coba akun demo — klik untuk mengisi otomatis sari@sdn3bandung.sch.id · lahseko123" > /dev/null 2>&1
agent-browser wait 500 > /dev/null 2>&1
agent-browser find role button click --name "Masuk" > /dev/null 2>&1
agent-browser wait --load networkidle > /dev/null 2>&1
agent-browser wait 2500 > /dev/null 2>&1
if on_error_page; then
  echo "[login] server died mid-login, recovering..."
  recover_page
  # if bounced back to public view, re-login
  if agent-browser snapshot -i -c 2>/dev/null | rg -q '"Selamat datang kembali"'; then
    agent-browser find role button click --name "Coba akun demo — klik untuk mengisi otomatis sari@sdn3bandung.sch.id · lahseko123" > /dev/null 2>&1
    agent-browser wait 500 > /dev/null 2>&1
    agent-browser find role button click --name "Masuk" > /dev/null 2>&1
    agent-browser wait 2500 > /dev/null 2>&1
  fi
fi
echo "[login] app state:"
agent-browser snapshot -i -c 2>&1 | rg 'Dashboard|PPDB|Pengumuman|Pengaturan|Selamat datang kembali' | head -6

########## 2. PPDB MODULE ##########
log "STEP 2: PPDB module"
ensure_server
if on_error_page; then recover_page; fi
agent-browser find role button click --name "PPDB" > /dev/null 2>&1
agent-browser wait 3000 > /dev/null 2>&1
if on_error_page; then
  echo "[ppdb] server died, recovering..."
  recover_page
fi
echo "[ppdb] module snapshot:"
agent-browser snapshot -c 2>&1 | rg -i "PPDB-2026|Diterima|Menunggu|Ditolak|Total Pendaftar|Sedang Dibuka|Pendaftar$" | head -25

# click Terima (desktop quick action has title="Terima")
log "STEP 2b: PPDB Terima quick action"
agent-browser find first 'button[title="Terima"]' click 2>&1 | head -1
agent-browser wait 2500 > /dev/null 2>&1
if on_error_page; then
  echo "[ppdb-terima] server died, recovering..."
  recover_page
fi
echo "[ppdb-terima] toast check (expect: diterima!):"
agent-browser snapshot -c 2>&1 | rg -i "diterima!|Selamat datang di" | head -3
echo "[ppdb-terima] table after (Menunggu count + statuses):"
agent-browser snapshot -c 2>&1 | rg -o "Menunggu|Diterima|Ditolak" | sort | uniq -c

########## 3. ANNOUNCEMENTS MODULE ##########
log "STEP 3: Pengumuman module"
ensure_server
if on_error_page; then recover_page; fi
agent-browser find role button click --name "Pengumuman" > /dev/null 2>&1
agent-browser wait 3000 > /dev/null 2>&1
if on_error_page; then
  echo "[ann] server died, recovering..."
  recover_page
fi
echo "[ann] module snapshot (titles + stats):"
agent-browser snapshot -c 2>&1 | rg -i "Jadwal Ujian|Libur Nasional|Ekstrakurikuler|Rapat Wali|Pengambilan Rapor|Total Pengumuman|Buat Pengumuman" | head -12

log "STEP 3b: create announcement"
agent-browser find role button click --name "Buat Pengumuman" > /dev/null 2>&1
agent-browser wait 1200 > /dev/null 2>&1
if on_error_page; then
  echo "[ann-create] server died, recovering..."
  recover_page
  agent-browser find role button click --name "Buat Pengumuman" > /dev/null 2>&1
  agent-browser wait 1200 > /dev/null 2>&1
fi
agent-browser find first 'input[placeholder^="cth. Jadwal Ujian"]' fill "Uji Coba E2E Pengumuman" 2>&1 | head -1
agent-browser find first 'textarea[placeholder^="Tulis isi"]' fill "Ini adalah pengumuman uji coba otomatis dari pengujian E2E. Isi ini cukup panjang agar tidak terpotong oleh line clamp dan tetap terbaca baik pada kartu pengumuman." 2>&1 | head -1
agent-browser find role button click --name "Terbitkan" > /dev/null 2>&1
agent-browser wait 2500 > /dev/null 2>&1
if on_error_page; then
  echo "[ann-create] server died after submit, recovering..."
  recover_page
fi
echo "[ann-create] toast + new card check:"
agent-browser snapshot -c 2>&1 | rg -i "Pengumuman dibuat|Uji Coba E2E" | head -4
echo "[ann-create] total cards now:"
agent-browser snapshot -c 2>&1 | rg -c "Uji Coba E2E|Jadwal Ujian|Libur Nasional|Ekstrakurikuler|Rapat Wali|Pengambilan Rapor" || echo "0 titles found"

########## 4. SETTINGS MODULE ##########
log "STEP 4: Pengaturan module"
ensure_server
if on_error_page; then recover_page; fi
agent-browser find role button click --name "Pengaturan" > /dev/null 2>&1
agent-browser wait 3000 > /dev/null 2>&1
if on_error_page; then
  echo "[settings] server died, recovering..."
  recover_page
fi
echo "[settings] module snapshot (profile fields loaded):"
agent-browser snapshot -c 2>&1 | rg -i "SDN 3 Bandung|20212345|Profil Sekolah|Tahun Ajaran|Profil Saya|Tentang Lahseko|v1.0 Beta" | head -12

log "STEP 4b: edit phone + save"
agent-browser find first 'input[placeholder^="cth. 022"]' fill "022-7654321" 2>&1 | head -1
agent-browser wait 300 > /dev/null 2>&1
agent-browser find role button click --name "Simpan Profil" > /dev/null 2>&1
agent-browser wait 2500 > /dev/null 2>&1
if on_error_page; then
  echo "[settings-save] server died, recovering..."
  recover_page
fi
echo "[settings-save] toast check (expect: Profil sekolah tersimpan):"
agent-browser snapshot -c 2>&1 | rg -i "tersimpan|perubahan belum" | head -3

########## 5. FINAL: console errors ##########
log "STEP 5: browser errors"
agent-browser errors
echo "ERRORS_EXIT=$?"

log "DONE"
