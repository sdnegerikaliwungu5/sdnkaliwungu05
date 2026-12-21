import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Caveat } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Lahseko — Kelola Sekolah Lebih Mudah",
  description:
    "School ERP yang ramah dan mudah digunakan. Kelola data siswa, absensi, nilai, rapor, tabungan, perpustakaan, keuangan, dan banyak lagi dalam satu platform.",
  keywords: [
    "Lahseko",
    "manajemen sekolah",
    "school ERP",
    "sekolah",
    "pendidikan",
    "Indonesia",
    "data siswa",
    "absensi",
    "nilai",
    "rapor",
  ],
  authors: [{ name: "Lahseko" }],
  // Ikon situs memakai file convention: src/app/icon.png & apple-icon.png
  // (mark "l" resmi dari logo Lahseko — jelas terbaca di ukuran kecil)
  openGraph: {
    title: "Lahseko — Kelola Sekolah Lebih Mudah",
    description:
      "School ERP yang ramah dan mudah digunakan. Satu platform untuk semua kebutuhan sekolah.",
    type: "website",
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
        className={`${jakarta.variable} ${caveat.variable} font-sans antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
