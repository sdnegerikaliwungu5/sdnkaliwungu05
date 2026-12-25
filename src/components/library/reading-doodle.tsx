'use client'

/* Ilustrasi coretan tangan perpustakaan, segaya dengan hero beranda. */

import { motion } from 'framer-motion'

const INK = '#38418c'

/** Garis yang seolah digambar sekali saat halaman dibuka */
function Stroke({ d, delay = 0, color = INK, width = 3 }: { d: string; delay?: number; color?: string; width?: number }) {
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 1.1, delay, ease: 'easeInOut' }}
    />
  )
}

/** Sapuan warna seperti krayon */
function Wash({ d, color, opacity = 1 }: { d: string; color: string; opacity?: number }) {
  return <path d={d} fill={color} opacity={opacity} stroke="none" />
}

export function ReadingDoodle() {
  return (
    <svg
      viewBox="0 0 520 360"
      className="h-auto w-full"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Ilustrasi coretan dua anak asyik membaca di dekat rak buku"
    >
      {/* latar */}
      <Wash color="#e6eaf9" d="M60 150 C58 60 170 20 258 58 C340 10 470 54 458 148 C530 200 490 320 380 312 C300 356 180 340 130 316 C36 326 8 210 60 150 Z" />
      <Wash color="#fde68a" opacity={0.55} d="M70 318 C140 292 390 292 456 318 C420 350 110 352 70 318 Z" />
      <Stroke d="M62 318 C150 310 370 312 462 318" width={2.5} />

      {/* rak buku */}
      <Wash color="#ffffff" d="M52 92 h112 v222 h-112 Z" />
      <Stroke d="M52 92 C90 88 130 90 164 92 C167 160 162 244 164 314 M52 92 C49 170 55 250 52 314 M54 164 C92 160 130 166 162 163 M54 238 C90 235 128 241 162 238" />
      <Wash color="#f43f5e" d="M62 112 h16 v50 h-16 Z M134 190 h15 v46 h-15 Z M70 262 h15 v50 h-15 Z" />
      <Wash color="#8597e0" d="M82 104 h15 v58 h-15 Z M64 184 h17 v52 h-17 Z M112 258 h16 v54 h-16 Z" />
      <Wash color="#86efac" d="M101 118 h17 v44 h-17 Z M85 178 h14 v58 h-14 Z M132 268 h16 v44 h-16 Z" />
      <Wash color="#fbbf24" d="M124 122 L138 118 L152 160 L138 164 Z M103 192 h16 v44 h-16 Z M89 270 h18 v42 h-18 Z" />
      <Stroke delay={0.3} width={2} d="M62 112 h16 v50 h-16 Z M82 104 h15 v58 h-15 Z M101 118 h17 v44 h-17 Z M124 122 L138 118 L152 160 L138 164 Z M64 184 h17 v52 M85 236 v-58 h14 v58 M103 236 v-44 h16 v44 M134 236 v-46 h15 v46 M70 312 v-50 h15 v50 M89 312 v-42 h18 v42 M112 312 v-54 h16 v54 M132 312 v-44 h16 v44" />

      {/* tanaman di atas rak */}
      <Wash color="#86efac" d="M92 70 C70 68 66 44 90 52 C86 28 118 26 112 52 C136 40 140 70 114 72 Z" />
      <Wash color="#fb923c" d="M88 70 h32 l-5 22 h-22 Z" />
      <Stroke delay={0.5} width={2.5} d="M88 70 h32 l-5 22 h-22 Z M104 70 C100 58 90 54 82 56 M104 70 C104 54 104 46 100 38 M104 70 C110 58 120 54 128 56" />

      {/* anak pertama, duduk membaca */}
      <g transform="translate(248 196)">
        <circle cx="0" cy="0" r="30" fill="#fde3c8" />
        <Wash color={INK} d="M-31 2 C-38 -40 34 -46 32 -4 C18 -8 8 -18 4 -24 C-4 -10 -18 -2 -31 2 Z" />
        <Stroke delay={0.6} width={2.5} d="M-12 4 q4 -5 8 0 M8 4 q4 -5 8 0 M-6 15 q8 8 16 0" />
        <Wash color="#ffffff" d="M-24 34 Q2 26 28 34 L34 84 Q2 92 -30 84 Z" />
        <Wash color="#f43f5e" d="M-30 84 Q2 92 34 84 C66 92 72 118 40 120 C10 112 -6 112 -34 120 C-68 118 -60 92 -30 84 Z" />
        <Stroke delay={0.7} d="M-24 36 C-30 50 -30 68 -30 84 M28 36 C34 52 34 68 34 84 M-30 84 C-62 94 -66 118 -34 120 C-14 112 14 112 40 120 C72 118 66 92 34 84" />
        {/* buku terbuka */}
        <Wash color="#fbbf24" d="M-42 56 C-24 48 -8 52 2 62 C12 52 30 48 48 56 L48 90 C30 84 12 86 2 96 C-8 86 -24 84 -42 90 Z" />
        <Wash color="#ffffff" d="M-36 58 C-22 54 -8 56 2 66 C12 56 26 54 42 58 L42 83 C28 80 12 81 2 90 C-8 81 -22 80 -36 83 Z" />
        <Stroke delay={0.9} width={2.5} d="M-42 56 C-24 48 -8 52 2 62 C12 52 30 48 48 56 L48 90 C30 84 12 86 2 96 C-8 86 -24 84 -42 90 Z M2 62 v34 M-30 66 q12 -2 22 3 M-30 74 q12 -2 22 3 M14 69 q10 -5 22 -3 M14 77 q10 -5 22 -3" />
      </g>

      {/* anak kedua, duduk di tumpukan buku */}
      <Wash color="#8597e0" d="M352 292 h96 v24 h-96 Z" />
      <Wash color="#86efac" d="M360 268 h84 v24 h-84 Z" />
      <Wash color="#f43f5e" d="M348 244 h88 v24 h-88 Z" />
      <Stroke delay={0.5} width={2.5} d="M352 292 h96 v24 h-96 Z M360 268 h84 v24 h-84 Z M348 244 h88 v24 h-88 Z M362 256 h40 M376 280 h40 M368 304 h46" />
      <g transform="translate(392 138)">
        <Wash color={INK} d="M-24 -4 C-52 -6 -52 34 -30 36 C-24 26 -24 14 -18 8 Z M24 -4 C52 -6 52 34 30 36 C24 26 24 14 18 8 Z" />
        <circle cx="0" cy="0" r="27" fill="#fde3c8" />
        <Wash color={INK} d="M-28 2 C-34 -38 34 -38 28 2 C14 -4 4 -12 2 -20 C-4 -8 -16 0 -28 2 Z" />
        <Stroke delay={0.8} width={2.5} d="M-10 3 v2 M10 3 v2 M-8 13 q8 8 16 0" />
        <Wash color="#ffffff" d="M-20 30 Q0 24 20 30 L22 70 Q0 76 -22 70 Z" />
        <Wash color="#617cd1" d="M-22 70 Q0 76 22 70 L36 104 Q0 114 -36 104 Z" />
        <Stroke delay={1} d="M-20 32 L-22 70 L-36 104 Q0 114 36 104 L22 70 L20 32 M-16 108 C-18 124 -24 132 -34 134 M16 108 C18 124 24 132 34 132" />
        <Wash color="#f43f5e" d="M-34 46 L0 56 L34 46 L34 74 L0 84 L-34 74 Z" />
        <Stroke delay={1.1} width={2.5} d="M-34 46 L0 56 L34 46 L34 74 L0 84 L-34 74 Z M0 56 v28" />
      </g>

      {/* hiasan: bohlam ide, pesawat kertas, bintang, hati */}
      <circle cx="310" cy="84" r="20" fill="#fcd34d" />
      <Stroke delay={1.2} color="#f59e0b" width={2.5} d="M302 106 C300 96 286 92 290 78 C294 58 328 60 330 80 C332 92 320 96 318 106 Z M303 113 h14 M310 48 v-10 M340 60 l8 -7 M280 60 l-8 -7 M346 86 h10 M274 86 h-10" />
      <path d="M196 96 C222 52 262 112 236 122 C218 128 214 92 250 66" fill="none" stroke="#617cd1" strokeWidth="2" strokeDasharray="2 8" />
      <path d="M180 104 L218 86 L202 120 L197 108 Z" fill="#ffffff" stroke={INK} strokeWidth="2.5" />
      <Stroke delay={1.3} color="#f59e0b" width={2.5} d="M452 92 l5 12 13 1 -10 9 3 13 -11 -7 -11 7 3 -13 -10 -9 13 -1 Z" />
      <Stroke delay={1.4} color="#f43f5e" width={2.5} d="M196 164 c-6 -11 -22 -2 -11 9 l11 10 11 -10 c11 -11 -5 -20 -11 -9" />
    </svg>
  )
}
