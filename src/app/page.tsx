'use client'

import { useAuthUI } from '@/lib/auth-store'
import { Providers } from '@/components/app/providers'
import { SchoolHomepage } from '@/components/school-home/school-home'
import { LoginPage } from '@/components/login/login-page'
import { AppShell } from '@/components/app/app-shell'

export default function Home() {
  const { view } = useAuthUI()

  return (
    <Providers>
      {view === 'login' ? <LoginPage /> : view === 'app' ? <AppShell /> : <SchoolHomepage />}
    </Providers>
  )
}
