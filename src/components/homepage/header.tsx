'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthUI } from '@/lib/auth-store'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

const navLinks = [
  { label: 'Fitur', href: '#fitur' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
]

export function Header() {
  const { openLogin } = useAuthUI()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b transition-all duration-300 ${
        scrolled
          ? 'border-border/70 bg-white/90 shadow-sm shadow-brand-100/40 backdrop-blur-xl'
          : 'border-border/50 bg-white/85 backdrop-blur-lg'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <a href="/" className="flex items-center gap-2.5" aria-label="Lahseko — kembali ke beranda">
          <Image
            src="/logo.svg"
            alt="Lahseko"
            width={140}
            height={56}
            priority
            className="h-7 w-auto"
          />
        </a>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors after:absolute after:bottom-1 after:left-1/2 after:h-0.5 after:w-0 after:-translate-x-1/2 after:rounded-full after:bg-brand-500 after:transition-all after:duration-200 hover:text-brand-700 hover:after:w-4"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Desktop CTA */}
        <div className="hidden items-center gap-2.5 md:flex">
          <Button
            variant="outline"
            onClick={openLogin}
            className="h-11 rounded-xl border-border bg-white px-5 font-medium text-slate-700 transition-all hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
          >
            Masuk
          </Button>
          <Button
            onClick={openLogin}
            className="h-11 rounded-xl bg-brand-600 px-5 font-semibold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-600/30"
          >
            Mulai Gratis
          </Button>
        </div>

        {/* Mobile Menu */}
        <div className="md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Buka menu navigasi">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 pt-8">
              <SheetHeader>
                <SheetTitle className="flex items-center text-left">
                  <Image
                    src="/logo.svg"
                    alt="Lahseko"
                    width={125}
                    height={50}
                    className="h-6 w-auto"
                  />
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Menu navigasi Lahseko: jelajahi fitur atau masuk ke akun Anda.
                </SheetDescription>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-1 px-4" aria-label="Navigasi seluler">
                {navLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-4 py-3 text-base font-medium text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
                  >
                    {link.label}
                  </a>
                ))}
                <div className="mt-4 flex flex-col gap-2.5 border-t border-border/70 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => { setOpen(false); openLogin() }}
                    className="h-11 w-full rounded-xl border-border bg-white font-medium text-slate-700 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                  >
                    Masuk
                  </Button>
                  <Button
                    onClick={() => { setOpen(false); openLogin() }}
                    className="h-11 w-full rounded-xl bg-brand-600 font-semibold text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700"
                  >
                    Mulai Gratis
                  </Button>
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
