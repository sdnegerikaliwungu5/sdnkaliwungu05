import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // Matikan badge lingkaran gelap Next.js DevTools di pojok kiri bawah —
  // tampilannya mirip logo lain (lingkaran gelap + huruf putih) dan kerap
  // disalahpahami sebagai logo pihak ketiga pada aplikasi Lahseko.
  devIndicators: false,
  // exceljs (export daftar hadir) & driver libsql/Turso berjalan di server —
  // jangan di-bundle oleh webpack
  serverExternalPackages: ["exceljs", "@libsql/client", "@prisma/adapter-libsql"],
};

export default nextConfig;
