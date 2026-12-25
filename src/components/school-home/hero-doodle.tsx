'use client'

/* Ilustrasi coretan tangan untuk hero: gedung sekolah, bendera, dan dua murid. */

const INK = '#2f3770'

function Kid({ x, girl = false }: { x: number; girl?: boolean }) {
  return (
    <g transform={`translate(${x} 262)`}>
      {/* tas */}
      <rect x={girl ? 14 : -30} y="42" width="18" height="34" rx="8" fill="#f59e0b" />
      {/* kaki */}
      <path d="M-9 92 L-11 116 L-19 117 M9 92 L11 116 L19 117" fill="none" />
      {/* bawahan merah */}
      <path d={girl ? 'M-17 72 H17 L24 96 Q0 101 -24 96 Z' : 'M-18 72 H18 L17 96 L3 96 L0 84 L-3 96 L-17 96 Z'} fill="#e11d48" />
      {/* baju putih */}
      <path d="M-18 42 Q0 34 18 42 L17 73 Q0 76 -17 73 Z" fill="#ffffff" />
      <path d="M-4 39 L0 56 L4 39" fill="#e11d48" />
      {/* tangan: satu melambai */}
      <path d={girl ? 'M-17 48 Q-30 58 -30 70 M17 48 Q34 40 35 24' : 'M17 48 Q30 58 30 70 M-17 48 Q-34 40 -35 24'} fill="none" />
      {/* kepala */}
      {girl && <path d="M-21 14 Q-34 22 -30 38 M21 14 Q34 22 30 38" fill="none" strokeWidth="7" />}
      <circle cx="0" cy="17" r="21" fill="#fde3c8" />
      <path d="M-21 14 Q-18 -8 2 -5 Q21 -5 21 14 Q8 12 3 3 Q-6 14 -21 14 Z" fill={INK} />
      <path d="M-8 20 v1 M8 20 v1" strokeWidth="4.5" fill="none" />
      <path d="M-7 27 Q0 33 7 27" fill="none" />
    </g>
  )
}

export function HeroDoodle({ ppdbOpen, ppdbYear }: { ppdbOpen: boolean; ppdbYear?: string }) {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <svg
        viewBox="0 0 520 420"
        className="h-auto w-full"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label="Ilustrasi gedung sekolah berbendera merah putih dengan dua murid yang melambaikan tangan"
      >
        {/* latar */}
        <path
          d="M70 150 C90 50 220 40 300 70 C390 40 500 120 480 230 C500 330 420 390 300 376 C190 402 50 372 42 280 C20 220 40 180 70 150 Z"
          fill="#e6eaf9"
          stroke="none"
        />

        {/* matahari */}
        <circle cx="82" cy="78" r="25" fill="#fcd34d" />
        <path d="M82 38 v-14 M82 118 v14 M42 78 h-14 M122 78 h14 M54 50 l-9 -9 M110 50 l9 -9 M54 106 l-9 9 M110 106 l9 9" />

        {/* awan: disembunyikan bila tempatnya dipakai papan PPDB */}
        {!ppdbOpen && (
          <path d="M372 76 q-4 -24 22 -22 q10 -22 36 -10 q28 -6 26 20 q22 2 16 20 q-4 10 -20 8 h-70 q-22 0 -10 -16 Z" fill="#ffffff" />
        )}

        {/* bendera */}
        <path d="M258 118 V46" />
        <path d="M260 49 q16 -8 30 0 t30 0 v14 q-16 8 -30 0 t-30 0 Z" fill="#e11d48" />
        <path d="M260 63 q16 -8 30 0 t30 0 v14 q-16 8 -30 0 t-30 0 Z" fill="#ffffff" />

        {/* gedung */}
        <path d="M122 204 H398 L399 350 H121 Z" fill="#ffffff" />
        <path d="M104 208 L259 116 L416 207 Z" fill="#617cd1" />
        <circle cx="260" cy="175" r="18" fill="#ffffff" />
        <path d="M260 165 v10 l8 5" />
        <path d="M205 226 H315 V250 H205 Z" fill="#fef3c7" />
        <text x="260" y="243" textAnchor="middle" fill={INK} stroke="none" fontSize="14" fontWeight="800">
          SEKOLAH
        </text>
        {[146, 338].map((x) =>
          [228, 286].map((y) => (
            <g key={`${x}-${y}`}>
              <rect x={x} y={y} width="36" height="34" rx="4" fill="#ccd5f2" />
              <path d={`M${x + 18} ${y} v34 M${x} ${y + 17} h36`} strokeWidth="2" />
            </g>
          )),
        )}
        <path d="M232 350 V290 Q260 264 288 290 V350 Z" fill="#f59e0b" />
        <circle cx="276" cy="320" r="3" fill={INK} />

        {/* pohon */}
        <path d="M66 350 V296 M446 350 V300" strokeWidth="6" />
        <path d="M66 304 C30 310 20 268 46 254 C40 222 90 214 94 248 C120 262 108 308 66 304 Z" fill="#86efac" />
        <path d="M446 308 C416 314 404 276 428 264 C424 234 470 228 474 260 C500 272 488 312 446 308 Z" fill="#86efac" />

        {/* tanah */}
        <path d="M24 380 Q140 368 260 380 T500 378" />
        <path d="M232 356 Q216 372 200 376 M288 356 Q304 372 322 376" strokeDasharray="4 8" />

        <Kid x={128} />
        <Kid x={394} girl />

        {/* coretan hiasan */}
        <path d="M170 86 l5 12 13 1 -10 8 3 13 -11 -7 -11 7 3 -13 -10 -8 13 -1 Z" stroke="#f59e0b" />
        <path d="M478 172 c-8 -12 -26 0 -12 12 l12 10 12 -10 c14 -12 -4 -24 -12 -12 Z" stroke="#f43f5e" />
        <path d="M26 190 q8 -10 16 0 t16 0 t16 0" stroke="#617cd1" />
      </svg>

      {/* papan PPDB: hanya tampil saat pendaftaran dibuka */}
      {ppdbOpen && (
        <a
          href="#ppdb"
          className="absolute -top-2 right-0 block rotate-3 rounded-2xl border border-border/70 bg-white px-4 py-3 text-center shadow-xl shadow-brand-600/20 transition-all duration-200 hover:-translate-y-1 hover:rotate-0 sm:right-2"
        >
          <span className="block text-lg font-extrabold leading-tight text-slate-900 sm:text-2xl">
            PPDB <span className="text-brand-600">dibuka</span>
          </span>
          {ppdbYear && <span className="block text-xs font-semibold text-emerald-700">T.A. {ppdbYear}</span>}
          <span className="font-hand mt-1 block text-lg font-bold leading-none text-warm-deep">yuk, daftar!</span>
        </a>
      )}
    </div>
  )
}
