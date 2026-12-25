import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    // tsc --noEmit kini 0 error — biarkan build gagal keras bila ada regresi tipe,
    // bukan diteruskan diam-diam seperti sebelumnya (penyebab halaman rusak diam-diam).
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
  // Matikan badge lingkaran gelap Next.js DevTools di pojok kiri bawah —
  // tampilannya mirip logo lain (lingkaran gelap + huruf putih) dan kerap
  // disalahpahami sebagai logo pihak ketiga pada aplikasi Lahseko.
  devIndicators: false,
  // Driver libsql/Turso punya binding native — wajib tetap di-external-kan.
  // (exceljs sengaja TIDAK di-external-kan lagi: file tracing standalone/
  // serverless melewatkan berkas ESM (require.mjs) dependensi transitifnya —
  // generator-function, async-function, … — sehingga export daftar hadir
  // 500 "Cannot find module …/require.mjs" saat runtime. Di-bundle = aman.)
  serverExternalPackages: ["@libsql/client", "@prisma/adapter-libsql"],
};

export default nextConfig;
