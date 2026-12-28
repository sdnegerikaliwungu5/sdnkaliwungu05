import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Caveat, Great_Vibes, Playfair_Display } from "next/font/google";
import "./globals.css";
import { db } from "@/lib/db";
import { Toaster } from "@/components/ui/sonner";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// huruf piagam penghargaan — baru diunduh saat dipakai
const greatVibes = Great_Vibes({ variable: "--font-script", subsets: ["latin"], weight: "400", preload: false });
const playfair = Playfair_Display({ variable: "--font-serif-piagam", subsets: ["latin"], preload: false });

// Judul & deskripsi mengikuti Pengaturan, supaya aplikasi bisa dipakai sekolah mana pun
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const school = await db.school
    .findUnique({ where: { id: "school" }, select: { name: true, district: true, city: true, province: true } })
    .catch(() => null);
  const name = school?.name ?? "Beranda Sekolah";
  const title = school?.city ? `${name} — ${school.city}` : name;
  const description = `Situs resmi ${name}: informasi sekolah, pengumuman terbaru, dan pendaftaran murid baru (PPDB) online.`;
  // Ikon situs memakai file convention: src/app/icon.png & apple-icon.png
  return {
    title,
    description,
    authors: [{ name }],
    openGraph: { title, description, type: "website", locale: "id_ID", siteName: name },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#617CD1",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${jakarta.variable} ${caveat.variable} ${greatVibes.variable} ${playfair.variable} font-sans antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
