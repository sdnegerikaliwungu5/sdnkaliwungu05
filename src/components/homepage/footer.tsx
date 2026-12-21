import Image from 'next/image'
import { Instagram, Twitter, Youtube } from 'lucide-react'

const footerLinks = {
  Produk: ['Data Siswa', 'Data Guru', 'Absensi', 'Nilai'],
  Perusahaan: ['Tentang Kami', 'Blog', 'Karir', 'Kontak'],
  Bantuan: ['Pusat Bantuan', 'Panduan', 'Status'],
}

const socialLinks = [
  { label: 'Instagram', icon: Instagram, href: '#' },
  { label: 'Twitter', icon: Twitter, href: '#' },
  { label: 'Youtube', icon: Youtube, href: '#' },
]

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800 bg-slate-900 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-10 py-12 md:flex-row md:justify-between md:gap-16">
          {/* Left - Brand */}
          <div className="md:max-w-xs">
            <a href="/" className="flex items-center gap-2.5" aria-label="Lahseko — kembali ke beranda">
              <Image
                src="/logo-white.svg"
                alt="Lahseko"
                width={140}
                height={56}
                className="h-8 w-auto"
              />
            </a>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Platform manajemen sekolah paling mudah di Indonesia.
            </p>
            <p className="mt-2 font-hand text-base text-slate-300">
              dibuat dengan <span className="text-rose-400">♥</span> untuk sekolah Indonesia
            </p>
            {/* Social Links */}
            <div className="mt-5 flex items-center gap-2">
              {socialLinks.map((s) => {
                const Icon = s.icon
                return (
                  <a
                    key={s.label}
                    href={s.href}
                    aria-label={s.label}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:bg-brand-600 hover:text-white"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                )
              })}
            </div>
          </div>

          {/* Right - Link Columns */}
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:gap-16">
            {Object.entries(footerLinks).map(([title, links]) => (
              <div key={title}>
                <h4 className="mb-4 text-sm font-semibold text-white">
                  {title}
                </h4>
                <ul className="flex flex-col gap-2.5">
                  {links.map((link) => (
                    <li key={link}>
                      <a
                        href="#"
                        className="text-sm text-slate-400 transition-colors hover:text-white"
                      >
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-800 py-6 text-sm sm:flex-row">
          <p className="text-slate-500">© 2025 Lahseko. Hak cipta dilindungi.</p>
          <div className="flex items-center gap-3 text-slate-500">
            <a href="#" className="transition-colors hover:text-slate-300">
              Kebijakan Privasi
            </a>
            <span className="text-slate-700">·</span>
            <a href="#" className="transition-colors hover:text-slate-300">
              Syarat & Ketentuan
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
