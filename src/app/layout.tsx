import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Caveat, Baloo_2 } from "next/font/google";
import "./globals.css";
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

const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "SD Negeri Kaliwungu 05 Kedungreja — Cilacap",
  description:
    "Situs resmi SD Negeri Kaliwungu 05 Kedungreja, Kabupaten Cilacap: informasi sekolah, pengumuman terbaru, dan pendaftaran murid baru (PPDB) online.",
  keywords: [
    "SD Negeri Kaliwungu 05",
    "SDN Kaliwungu 05 Kedungreja",
    "SD Kedungreja",
    "PPDB SD Cilacap",
    "pendaftaran murid baru",
    "sekolah dasar Cilacap",
  ],
  authors: [{ name: "SD Negeri Kaliwungu 05 Kedungreja" }],
  // Ikon situs memakai file convention: src/app/icon.png & apple-icon.png
  openGraph: {
    title: "SD Negeri Kaliwungu 05 Kedungreja — Cilacap",
    description:
      "Informasi sekolah, pengumuman, dan pendaftaran murid baru (PPDB) online SD Negeri Kaliwungu 05 Kedungreja.",
    type: "website",
    locale: "id_ID",
    siteName: "SD Negeri Kaliwungu 05 Kedungreja",
  },
};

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
        className={`${jakarta.variable} ${caveat.variable} ${baloo.variable} font-sans antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
