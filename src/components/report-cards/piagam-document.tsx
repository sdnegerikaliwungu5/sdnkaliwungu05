/** Piagam penghargaan A4 mendatar. Ukuran memakai cqw agar pratinjau dan cetak sama persis. */
import { formatAverage, rankWord } from '@/lib/peringkat'

export interface PiagamData {
  kop: { line1: string; line2: string; line3: string; address: string; contact: string }
  className: string
  semester: string
  academicYear: string
  period: 'tengah' | 'akhir'
  place: string
  date: string
  principal: string
  principalNip: string
  teacher: string
  teacherNip: string
  motivation: string
}

export interface PiagamStudent {
  id: number
  name: string
  rank: number
  average: number
}

export const PIAGAM_TEMPLATES = [
  { key: 'biru', label: 'Biru Emas', top: 54 },
  { key: 'hijau', label: 'Hijau Daun', top: 36 },
  { key: 'marun', label: 'Marun Klasik', top: 36 },
  { key: 'polos', label: 'Polos Elegan', top: 32 },
] as const

export type PiagamTemplate = (typeof PIAGAM_TEMPLATES)[number]['key'] | 'sendiri'

/** 297 mm = lebar halaman = 100cqw */
const mm = (v: number) => `${(v / 2.97).toFixed(3)}cqw`

const GOLD = '#c9932b'

/** salin satu hiasan sudut ke empat sudut halaman */
function Corners({ children }: { children: React.ReactNode }) {
  return (
    <>
      {['', 'translate(297 0) scale(-1 1)', 'translate(0 210) scale(1 -1)', 'translate(297 210) scale(-1 -1)'].map((t) => (
        <g key={t} transform={t || undefined}>{children}</g>
      ))}
    </>
  )
}

const STAR = 'M0,-5 L1.5,-1.6 L5,-1.5 L2.3,0.9 L3.1,4.5 L0,2.5 L-3.1,4.5 L-2.3,0.9 L-5,-1.5 L-1.5,-1.6 Z'

function Background({ template }: { template: Exclude<PiagamTemplate, 'sendiri'> }) {
  return (
    <svg viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      {template === 'biru' && (
        <>
          <rect width="297" height="210" fill="#fdfdff" />
          <Corners>
            <path d="M0,0 H105 C70,4 55,16 38,19 C20,23 12,34 9,52 C7,66 4,72 0,76 Z" fill="#dbe9fb" />
            <path d="M0,0 H82 C58,3 45,12 29,14 C14,17 10,29 0,48 Z" fill="#0d3b7a" />
            <path d="M82,0 C58,3 45,12 29,14 C14,17 10,29 0,48 V54 C11,34 16,22 31,19 C49,16 62,4 92,0 Z" fill={GOLD} />
          </Corners>
          <path d="M15,48 V22 H112 M185,22 H282 V188 H192 M105,188 H15 V48 M15,48 V188 M282,22 V48" fill="none" stroke={GOLD} strokeWidth="1.2" />
          <path d="M18,25 H112 M185,25 H279 V185 H192 M105,185 H18 V25" fill="none" stroke={GOLD} strokeWidth="0.4" />
          <path d="M137,30 L127,47 L135,45 L139,51 L148,34 Z M160,30 L170,47 L162,45 L158,51 L149,34 Z" fill="#0d3b7a" />
          <circle cx="148.5" cy="24" r="16" fill={GOLD} />
          <circle cx="148.5" cy="24" r="12.5" fill="#f3cd6b" stroke="#fff3cf" strokeWidth="0.8" />
          <path d={STAR} transform="translate(148.5 24) scale(1.5)" fill="#a8741a" />
          <path d="M70,188 H126 M171,188 H227" stroke={GOLD} strokeWidth="1" />
          {[[138, 0.8], [148.5, 1.4], [159, 0.8]].map(([x, k]) => (
            <path key={x} d={STAR} transform={`translate(${x} 188) scale(${k})`} fill={GOLD} />
          ))}
        </>
      )}
      {template === 'hijau' && (
        <>
          <rect width="297" height="210" fill="#fcfef9" />
          <rect x="9" y="9" width="279" height="192" fill="none" stroke="#2f6b3c" strokeWidth="2.4" />
          <rect x="13" y="13" width="271" height="184" fill="none" stroke={GOLD} strokeWidth="0.7" />
          <Corners>
            <path d="M0,0 H62 C44,10 30,14 20,24 C12,33 9,46 0,60 Z" fill="#e3f0dc" />
            <path d="M8,48 C14,34 22,22 48,9" fill="none" stroke="#2f6b3c" strokeWidth="0.9" />
            {[[13, 39, -20], [21, 27, -5], [32, 18, 20], [44, 11, 40], [19, 41, 60], [29, 29, 75], [40, 21, 95]].map(([x, y, r]) => (
              <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="3" ry="6.5" transform={`rotate(${r} ${x} ${y})`} fill={r > 45 ? '#6fa45a' : '#2f6b3c'} />
            ))}
          </Corners>
        </>
      )}
      {template === 'marun' && (
        <>
          <rect width="297" height="210" fill="#fffaf0" />
          <path d="M0,0 H297 V210 H0 Z M11,11 V199 H286 V11 Z" fill="#7a1f2b" fillRule="evenodd" />
          <rect x="14" y="14" width="269" height="182" fill="none" stroke={GOLD} strokeWidth="1.6" />
          <rect x="18" y="18" width="261" height="174" fill="none" stroke="#7a1f2b" strokeWidth="0.4" />
          <Corners>
            <path d="M14,14 H46 C40,22 30,20 27,27 C20,30 22,40 14,46 Z" fill={GOLD} />
            <circle cx="21" cy="21" r="3" fill="#7a1f2b" />
          </Corners>
        </>
      )}
      {template === 'polos' && (
        <>
          <rect width="297" height="210" fill="#ffffff" />
          <rect x="10" y="10" width="277" height="190" fill="none" stroke="#1f2937" strokeWidth="1.4" />
          <rect x="13" y="13" width="271" height="184" fill="none" stroke={GOLD} strokeWidth="0.6" />
          <Corners>
            <path d="M10,34 V10 H34" fill="none" stroke={GOLD} strokeWidth="3" />
          </Corners>
        </>
      )}
    </svg>
  )
}

export const PIAGAM_CSS = `
.pg { position:relative; width:100%; aspect-ratio:297 / 210; overflow:hidden; background:#fff; container-type:inline-size; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.pg p { margin:0; }
`

export const PIAGAM_PRINT_CSS = `
@media print {
  @page { size:A4 landscape; margin:0; }
  html, body { height:auto !important; overflow:visible !important; background:#fff !important; margin:0 !important; }
  body > *:not(#piagam-print) { display:none !important; }
  #piagam-print { position:static !important; overflow:visible !important; }
  #piagam-print .pg { width:297mm; height:209.6mm; }
  #piagam-print .pg + .pg { break-before:page; page-break-before:always; }
}
`

export function PiagamPage({
  student,
  data,
  template,
  image,
  top,
}: {
  student: PiagamStudent
  data: PiagamData
  template: PiagamTemplate
  /** latar unggahan sendiri (data URL), dipakai bila template = 'sendiri' */
  image?: string
  /** jarak teks dari tepi atas, mm */
  top: number
}) {
  const { kop } = data
  const semText = data.semester === '1' ? 'Ganjil' : 'Genap'
  const semester = data.period === 'tengah' ? `Tengah Semester ${semText}` : `Semester ${semText}`
  const sign = (title: string, name: string, nip: string) => (
    <div style={{ textAlign: 'center', width: mm(80) }}>
      <p>{title}</p>
      <div style={{ height: mm(17) }} />
      <p style={{ fontWeight: 700, textDecoration: 'underline' }}>{name || '................................'}</p>
      <p>NIP {nip || '-'}</p>
    </div>
  )
  return (
    <div className="pg">
      {template === 'sendiri' ? (
        image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        )
      ) : (
        <Background template={template} />
      )}
      <div
        style={{
          position: 'absolute', left: mm(30), right: mm(30), top: mm(top), textAlign: 'center', color: '#111',
          fontFamily: 'var(--font-serif-piagam), Georgia, serif', fontSize: mm(4), lineHeight: 1.35,
        }}
      >
        {kop.line1 && <p style={{ fontWeight: 700, fontSize: mm(3.4), textTransform: 'uppercase' }}>{kop.line1}</p>}
        {kop.line2 && <p style={{ fontWeight: 700, fontSize: mm(3.4), textTransform: 'uppercase' }}>{kop.line2}</p>}
        <p style={{ fontWeight: 700, fontSize: mm(4.6), textTransform: 'uppercase' }}>{kop.line3}</p>
        {kop.address && <p style={{ fontStyle: 'italic', fontSize: mm(2.7) }}>{kop.address}</p>}
        {kop.contact && <p style={{ fontStyle: 'italic', fontSize: mm(2.7) }}>{kop.contact}</p>}
        <div style={{ borderTop: `${mm(0.8)} solid #111`, margin: `${mm(1.5)} 0 0` }} />
        <p style={{ fontFamily: 'var(--font-script), cursive', fontSize: mm(14), lineHeight: 1.3, color: '#14305c', textShadow: `${mm(0.35)} ${mm(0.35)} 0 ${GOLD}` }}>
          Piagam Penghargaan
        </p>
        <p>DIBERIKAN KEPADA</p>
        <p style={{ fontWeight: 700, fontSize: mm(student.name.length > 32 ? 5.6 : 7.4), textTransform: 'uppercase' }}>{student.name}</p>
        <p style={{ marginTop: mm(1) }}>SEBAGAI</p>
        <p style={{ fontWeight: 700, fontSize: mm(7) }}>PERINGKAT {rankWord(student.rank)}</p>
        <p style={{ marginTop: mm(1) }}>
          Dengan total nilai rata-rata {formatAverage(student.average)} di Kelas {data.className} pada {semester} tahun ajaran {data.academicYear}.
        </p>
        {data.motivation && <p style={{ marginTop: mm(1.5), fontStyle: 'italic' }}>{data.motivation}</p>}
        <p style={{ textAlign: 'right', width: mm(80), marginLeft: 'auto', marginTop: mm(1.5) }}>
          <span style={{ display: 'block', textAlign: 'center' }}>{data.place ? `${data.place}, ` : ''}{data.date}</span>
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {sign('Kepala Sekolah', data.principal, data.principalNip)}
          {sign('Wali Kelas', data.teacher, data.teacherNip)}
        </div>
      </div>
    </div>
  )
}
