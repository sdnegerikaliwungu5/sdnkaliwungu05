#!/bin/bash
# Temporary watchdog: keeps the Next.js dev server alive on port 3000.
# (The sandbox kept OOM-killing / losing the server; this restores it quickly.)
cd /home/z/my-project
export NODE_OPTIONS="--max-old-space-size=768"
while true; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3000/api/settings 2>/dev/null)
  if [ "$code" != "200" ]; then
    pkill -f "next dev" 2>/dev/null
    pkill -f "next-server" 2>/dev/null
    pkill -f "bun run dev" 2>/dev/null
    sleep 1
    setsid nohup bun run dev > /dev/null 2>&1 < /dev/null &
  fi
  sleep 3
done
