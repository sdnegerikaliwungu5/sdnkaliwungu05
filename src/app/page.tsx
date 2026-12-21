'use client'

import { useAuthUI } from '@/lib/auth-store'
import { Providers } from '@/components/app/providers'
import { Header } from '@/components/homepage/header'
import { HeroSection } from '@/components/homepage/hero-section'
import { StatsSection } from '@/components/homepage/stats-section'
import { ModulesSection } from '@/components/homepage/modules-section'
import { BenefitsSection } from '@/components/homepage/benefits-section'
import { TestimonialsSection } from '@/components/homepage/testimonials-section'
import { HowItWorksSection } from '@/components/homepage/how-it-works-section'
import { FaqSection } from '@/components/homepage/faq-section'
import { CtaSection } from '@/components/homepage/cta-section'
import { Footer } from '@/components/homepage/footer'
import { BackToTop } from '@/components/homepage/back-to-top'
import { LoginPage } from '@/components/login/login-page'
import { AppShell } from '@/components/app/app-shell'

function Homepage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <HeroSection />
        <StatsSection />
        <ModulesSection />
        <BenefitsSection />
        <TestimonialsSection />
        <HowItWorksSection />
        <FaqSection />
        <CtaSection />
      </main>
      <Footer />
      <BackToTop />
    </div>
  )
}

export default function Home() {
  const { view } = useAuthUI()

  return (
    <Providers>
      {view === 'login' ? <LoginPage /> : view === 'app' ? <AppShell /> : <Homepage />}
    </Providers>
  )
}
