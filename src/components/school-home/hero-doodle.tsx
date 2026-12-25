'use client'

/* Ilustrasi coretan tangan untuk hero. Tanpa bingkai, supaya menyatu dengan latar halaman. */

import { motion } from 'framer-motion'

const INK = '#38418c'

/** Garis yang seolah digambar sekali saat halaman dibuka. */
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

/** Sapuan warna yang sengaja sedikit meleset dari garisnya, seperti diwarnai dengan krayon. */
function Wash({ d, color, opacity = 1 }: { d: string; color: string; opacity?: number }) {
  return <path d={d} fill={color} opacity={opacity} stroke="none" />
}

export function HeroDoodle({ ppdbOpen, ppdbYear }: { ppdbOpen: boolean; ppdbYear?: string }) {
  return (
    <div className="relative mx-auto w-full max-w-2xl">
      <svg
        viewBox="0 0 560 440"
        className="h-auto w-full overflow-visible"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label="Ilustrasi coretan sekolah berbendera merah putih di antara perbukitan, dengan dua murid yang berlari gembira"
      >
        <defs>
          <radialGradient id="bukit" cx="0.5" cy="0.25" r="0.55">
            <stop offset="0.6" stopColor="#bbf7d0" />
            <stop offset="1" stopColor="#bbf7d0" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* sapuan warna latar */}
        <Wash color="#e6eaf9" d="M96 188 C92 96 196 60 286 92 C356 40 488 84 476 178 C552 226 502 338 404 332 C340 392 204 376 160 332 C62 344 26 236 96 188 Z" />
        <Wash color="#fef3c7" opacity={0.8} d="M40 66 C58 34 122 36 128 76 C142 112 98 136 68 122 C34 118 24 90 40 66 Z" />

        {/* perbukitan */}
        <path d="M6 356 C60 292 128 300 188 340 C250 296 352 286 420 338 C470 306 520 312 556 350 C546 414 430 446 280 440 C130 446 18 420 6 356 Z" fill="url(#bukit)" />
        <Stroke d="M10 350 C60 294 126 300 184 338" color="#16a34a" width={2.5} />
        <Stroke d="M394 322 C452 298 515 308 550 342" color="#16a34a" width={2.5} delay={0.1} />

        {/* matahari */}
        <circle cx="80" cy="80" r="23" fill="#fcd34d" />
        <Stroke d="M76 82 C74 74 88 72 90 82 C92 96 66 98 62 82 C58 60 92 50 104 70 C116 94 94 112 72 106" color="#f59e0b" />
        <Stroke d="M80 40 q4 -8 0 -16 M118 56 q10 -2 14 -12 M124 96 q8 6 18 4 M42 100 q-10 2 -14 12 M38 62 q-8 -6 -18 -4" color="#f59e0b" delay={0.5} />

        {/* gedung sekolah */}
        <Wash color="#ffffff" d="M168 228 C222 220 332 222 396 228 C402 266 398 310 400 340 C330 350 232 346 166 342 C170 304 164 266 168 228 Z" />
        <Wash color="#8597e0" d="M146 232 C190 208 236 168 282 140 C330 172 374 206 420 230 C350 222 220 222 146 232 Z" />
        <Stroke d="M142 230 C190 206 238 164 280 136 C326 166 372 204 418 226" delay={0.2} />
        <Stroke d="M152 232 C232 218 330 220 410 232" delay={0.35} />
        <Stroke d="M166 232 C170 270 162 306 164 340 C236 350 328 346 396 340 C392 306 400 268 394 232" delay={0.45} />
        <Stroke d="M280 138 C278 120 282 98 280 74" delay={0.6} />
        <Wash color="#f43f5e" d="M282 76 C300 66 312 88 340 74 L339 91 C314 104 300 83 282 93 Z" />
        <Wash color="#ffffff" d="M282 93 C300 83 314 104 339 91 L340 108 C312 122 300 100 282 110 Z" />
        <Stroke d="M281 76 C300 64 312 90 342 73 C338 86 342 96 340 108 C312 124 300 98 281 111" delay={0.8} width={2.5} />

        {/* jendela dan pintu */}
        <circle cx="281" cy="191" r="16" fill="#ffffff" />
        <Stroke d="M281 175 C304 174 303 208 281 207 C259 208 259 173 284 175 M281 183 v9 l8 4" delay={0.7} width={2.5} />
        <Wash color="#fde68a" d="M188 258 q18 -8 36 0 v32 q-18 5 -36 0 Z M338 258 q18 -8 36 0 v32 q-18 5 -36 0 Z" />
        <Stroke d="M186 262 C184 244 226 242 224 262 C226 272 222 284 224 290 C212 294 196 292 186 290 C188 280 184 272 186 262 M205 249 v43 M186 270 q19 -4 38 0" delay={0.8} width={2.5} />
        <Stroke d="M336 262 C334 244 376 242 374 262 C376 272 372 284 374 290 C362 294 346 292 336 290 C338 280 334 272 336 262 M355 249 v43 M336 270 q19 -4 38 0" delay={0.9} width={2.5} />
        <Wash color="#fbbf24" d="M258 344 C260 312 254 268 281 266 C308 268 302 312 304 344 Z" />
        <Stroke d="M254 342 C258 312 250 264 281 262 C312 264 304 312 308 342 M295 308 v2" delay={1} />

        {/* jalan setapak */}
        <Wash color="#fde68a" opacity={0.6} d="M258 346 C268 372 214 386 186 440 L322 440 C304 398 326 374 304 346 Z" />
        <Stroke d="M256 346 C266 374 214 388 188 436 M306 346 C324 376 298 398 320 436" delay={1.1} width={2.5} />

        {/* pohon */}
        <g transform="translate(-38 -4)">
          <Wash color="#86efac" d="M118 252 C150 244 168 272 150 290 C166 314 132 332 114 316 C90 332 62 310 78 290 C62 266 90 244 118 252 Z" />
          <Stroke d="M112 250 C132 232 164 252 154 276 C176 292 156 326 128 316 C112 336 74 326 80 300 C56 288 66 254 94 260 C96 254 102 250 112 250 M116 340 C112 318 118 300 114 282 M115 304 q10 -6 16 -16" delay={0.3} />
        </g>
        <g transform="translate(36 -4)">
          <Wash color="#86efac" d="M458 270 C488 266 502 292 484 304 C492 328 458 340 446 322 C420 328 412 298 434 290 C430 272 444 262 458 270 Z" />
          <Stroke d="M452 264 C474 250 498 272 488 292 C508 312 482 340 462 326 C448 344 414 328 422 306 C404 290 426 266 442 276 C442 270 446 267 452 264 M456 350 C452 332 458 318 454 300" delay={0.4} />
        </g>

        {/* dua murid berlari */}
        <g transform="translate(118 318) rotate(-6)">
          <circle cx="0" cy="0" r="17" fill="#fde3c8" />
          <Wash color={INK} d="M-17 -1 C-22 -24 16 -30 19 -5 C8 -6 2 -10 -1 -15 C-4 -6 -10 -3 -17 -1 Z" />
          <Wash color="#ffffff" d="M-13 18 Q0 14 13 18 L15 45 Q0 50 -15 45 Z" />
          <Wash color="#f43f5e" d="M-15 45 Q0 50 15 45 L21 63 L6 65 L0 56 L-7 66 L-21 62 Z" />
          <Stroke d="M-6 2 v1 M7 2 v1 M-6 9 q6 7 13 0" delay={1.2} />
          <Stroke d="M-12 20 C-26 22 -30 8 -34 2 M12 22 C24 30 30 38 36 34 M-9 65 C-14 78 -24 80 -32 76 M9 65 C10 78 20 82 24 94" delay={1.3} />
        </g>
        <g transform="translate(446 328) rotate(7)">
          <Wash color={INK} d="M-18 4 C-34 2 -36 28 -22 30 C-18 22 -16 14 -10 10 Z M18 4 C34 2 36 28 22 30 C18 22 16 14 10 10 Z" />
          <circle cx="0" cy="0" r="17" fill="#fde3c8" />
          <Wash color={INK} d="M-17 1 C-20 -26 20 -26 17 1 C8 -2 2 -8 1 -12 C-2 -4 -10 0 -17 1 Z" />
          <Wash color="#ffffff" d="M-12 18 Q0 14 12 18 L13 42 Q0 46 -13 42 Z" />
          <Wash color="#f43f5e" d="M-13 42 Q0 46 13 42 L23 64 Q0 72 -23 64 Z" />
          <Stroke d="M-7 2 v1 M6 2 v1 M-7 9 q6 7 13 0" delay={1.3} />
          <Stroke d="M11 20 C26 18 28 4 34 -2 M-11 22 C-22 30 -28 38 -36 34 M-7 68 C-8 82 -18 86 -22 94 M8 68 C14 80 24 80 30 74" delay={1.4} />
        </g>

        {/* pesawat kertas dan jejaknya */}
        <path d="M148 150 C176 108 236 138 214 164 C194 184 176 140 220 112 C246 96 268 110 270 104" fill="none" stroke="#617cd1" strokeWidth="2" strokeDasharray="2 8" />
        <path d="M136 158 L174 140 L158 174 L153 161 Z" fill="#ffffff" stroke={INK} strokeWidth="2.5" />

        {/* hiasan */}
        <Stroke d="M500 196 c-8 -14 -28 -2 -14 12 l14 12 14 -12 c14 -14 -6 -26 -14 -12" color="#f43f5e" delay={1.2} />
        <Stroke d="M40 208 l4 11 12 1 -9 8 3 12 -10 -7 -10 7 3 -12 -9 -8 12 -1 Z" color="#f59e0b" delay={1.3} width={2.5} />
        <Stroke d="M162 66 q9 -10 17 0 q8 -10 17 0 M200 40 q7 -8 13 0 q6 -8 13 0" delay={1.4} width={2.5} />
      </svg>

      {/* ajakan PPDB bergaya tulisan tangan: hanya tampil saat pendaftaran dibuka */}
      {ppdbOpen && (
        <a href="#ppdb" className="group absolute -top-10 right-0 block rotate-3 px-6 py-5 text-center sm:-top-8">
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M22 14 C58 -4 128 0 150 24 C170 52 140 86 84 88 C34 92 -4 70 6 42 C12 20 40 8 92 8"
              fill="#ffffff"
              stroke="#f59e0b"
              strokeWidth="2.5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span className="font-hand relative block text-2xl font-bold leading-none text-brand-800 group-hover:text-brand-600 sm:text-3xl">
            PPDB dibuka!
          </span>
          {ppdbYear && <span className="relative mt-1 block text-xs font-semibold text-slate-600">T.A. {ppdbYear}</span>}
          <span className="font-hand relative block text-lg font-bold leading-tight text-warm-deep">yuk, daftar ↓</span>
        </a>
      )}
    </div>
  )
}
