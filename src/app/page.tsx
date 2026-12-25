'use client'

import { useAuthUI } from '@/lib/auth-store'
import { Providers } from '@/components/app/providers'
import { SchoolHomepage } from '@/components/school-home/school-home'
import { LoginPage } from '@/components/login/login-page'
import { AppShell } from '@/components/app/app-shell'
import { Kiosk } from '@/components/library/kiosk'
import { useKiosk } from '@/lib/library/kiosk-store'

export default function Home() {
  const { view } = useAuthUI()
  // mode pengunjung bertahan walau halaman dimuat ulang; hanya bisa dibuka dengan sandi
  const kiosk = useKiosk((s) => s.active)

  return (
    <Providers>
      {view === 'login' ? <LoginPage /> : view === 'app' ? kiosk ? <Kiosk /> : <AppShell /> : <SchoolHomepage />}
    </Providers>
  )
}
