/** Lembar rapor A4 — dipakai untuk pratinjau di layar dan untuk cetak / PDF. */
import { Fragment } from 'react'
import { faseOfLevel } from '@/lib/grade-math'
import { formatDateID, formatDateIDLong } from '@/lib/format'

export interface RaporDocStudent {
  id: number
  nisn: string | null
  name: string
  subjects: { subject: string; category: string; final: number | null; tpFilled: number; uraian: string }[]
  attendance: { sakit: number; izin: number; alpha: number }
  waliNote: string
  parentNote: string
  kokurikuler: string
  ekskul: { ekskulId: number; name: string; keterangan: string }[]
  decision: { result: string | null; decisionDate: string }
}

export interface RaporDocData {
  school: {
    name: string
    address: string | null
    district: string | null
    city: string | null
    province: string | null
    principal: string | null
    principalNip: string | null
  } | null
  classroom: { name: string; level: number; homeroomTeacher: string; homeroomNip: string | null }
  semester: string
  academicYear: string
  period: 'tengah' | 'akhir'
  raporDate: string | null
}

export const RAPOR_CSS = `
.rp { box-sizing:border-box; padding:0 1mm; background:#fff; color:#111; font-size:10.5pt; line-height:1.4; text-align:left; }
.rp h3 { margin:0 0 5mm; text-align:center; font-size:14pt; font-weight:700; }
.rp table { width:100%; border-collapse:collapse; }
.rp thead { display:table-header-group; }
.rp th, .rp td { border:1px solid #555; padding:1.3mm 2mm; vertical-align:top; overflow-wrap:anywhere; }
.rp th { background:#d9d9d9; font-weight:700; text-align:center; vertical-align:middle; }
.rp .rp-c { text-align:center; }
.rp .rp-group td { font-weight:700; }
.rp-id { display:grid; grid-template-columns:1.35fr 1fr; column-gap:8mm; margin-bottom:4mm; }
.rp-id div { display:grid; grid-template-columns:27mm 3mm 1fr; margin-bottom:0.8mm; }
.rp-id b { font-weight:600; }
.rp-block { margin-top:4mm; }
.rp-box { min-height:16mm; white-space:pre-wrap; }
.rp-pair { display:grid; grid-template-columns:1.2fr 1fr; gap:8mm; align-items:start; }
.rp-sign { display:grid; grid-template-columns:repeat(3,1fr); gap:6mm; margin-top:7mm; text-align:center; }
.rp-sign .rp-space { height:20mm; }
.rp-sign u { text-underline-offset:3px; font-weight:600; }
.rp-sign small { display:block; font-size:9pt; }
.rp-screen { overflow-x:auto; border-radius:16px; background:#fff; padding:20px; box-shadow:0 1px 3px rgb(0 0 0 / .1); }
.rp-screen .rp { min-width:560px; }
`

export const RAPOR_PRINT_CSS = `
@media print {
  @page { size:A4; margin:12mm; }
  html, body { height:auto !important; overflow:visible !important; background:#fff !important; }
  body > *:not(#rapor-print) { display:none !important; }
  #rapor-print { position:static !important; overflow:visible !important; }
  #rapor-print .rp-wrap { padding:0 !important; max-width:none !important; }
  .rp { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .rp + .rp { break-before:page; page-break-before:always; }
  .rp .rp-group { break-after:avoid; page-break-after:avoid; }
  .rp tr, .rp .rp-keep { break-inside:avoid; page-break-inside:avoid; }
}
`

export function RaporDocument({ student, data }: { student: RaporDocStudent; data: RaporDocData }) {
  const school = data.school
  const { classroom } = data
  const level = classroom.level
  const schoolName = school?.name ?? 'Sekolah'
  const address = [school?.address, school?.district, school?.city, school?.province].filter(Boolean).join(', ')
  const place = (school?.city || school?.district || '').replace(/^(Kota|Kabupaten|Kab\.|Kecamatan|Kec\.)\s+/i, '')
  const semText = data.semester === '1' ? 'Ganjil' : 'Genap'
  // penomoran tiap kelompok dimulai dari 1
  const groups = [
    { title: 'A. Mata Pelajaran Wajib', rows: student.subjects.filter((s) => s.category !== 'mulok') },
    { title: 'B. Muatan Lokal', rows: student.subjects.filter((s) => s.category === 'mulok') },
  ].filter((g) => g.rows.length)

  const result = student.decision.result
  const decision =
    result === 'naik' ? `Naik ke Kelas ${level + 1}`
    : result === 'tinggal' ? `Tinggal di Kelas ${level}`
    : result === 'lulus' ? 'Lulus'
    : result === 'tidak-lulus' ? 'Tidak Lulus'
    : null

  const identity = (rows: [string, string][]) => (
    <section>
      {rows.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <span>:</span>
          <b>{value}</b>
        </div>
      ))}
    </section>
  )

  return (
    <article className="rp">
      <h3>Laporan Hasil Belajar (Rapor)</h3>

      <div className="rp-id">
        {identity([
          ['Nama Murid', student.name],
          ['NISN', student.nisn || '-'],
          ['Sekolah', schoolName],
          ['Alamat', address || '-'],
        ])}
        {identity([
          ['Kelas', classroom.name],
          ['Fase', faseOfLevel(level)],
          ['Semester', `${data.semester} (${semText})${data.period === 'tengah' ? ' - Tengah' : ''}`],
          ['Tahun Ajaran', data.academicYear],
        ])}
      </div>

      <table>
        <thead>
          <tr>
            <th style={{ width: '8%' }}>No.</th>
            <th style={{ width: '24%' }}>Mata Pelajaran</th>
            <th style={{ width: '11%' }}>Nilai Akhir</th>
            <th>Capaian Kompetensi</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.title}>
              <tr className="rp-group">
                <td colSpan={4}>{g.title}</td>
              </tr>
              {g.rows.map((s, i) => (
                <tr key={s.subject}>
                  <td className="rp-c">{i + 1}</td>
                  <td>{s.subject}</td>
                  <td className="rp-c">{s.final ?? '-'}</td>
                  <td>{s.tpFilled > 0 ? s.uraian : '-'}</td>
                </tr>
              ))}
            </Fragment>
          ))}
          {!groups.length && (
            <tr>
              <td colSpan={4} className="rp-c">Belum ada mata pelajaran</td>
            </tr>
          )}
        </tbody>
      </table>

      <table className="rp-block rp-keep">
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Kokurikuler</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div className="rp-box">{student.kokurikuler}</div>
            </td>
          </tr>
        </tbody>
      </table>

      <table className="rp-block">
        <thead>
          <tr>
            <th style={{ width: '8%' }}>No.</th>
            <th style={{ width: '35%' }}>Ekstrakurikuler</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {student.ekskul.map((e, i) => (
            <tr key={e.ekskulId}>
              <td className="rp-c">{i + 1}</td>
              <td>{e.name}</td>
              <td>{e.keterangan}</td>
            </tr>
          ))}
          {!student.ekskul.length && (
            <tr>
              <td className="rp-c">-</td>
              <td>-</td>
              <td>-</td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="rp-pair rp-block rp-keep">
        <table>
          <thead>
            <tr>
              <th colSpan={2}>Ketidakhadiran</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Sakit', student.attendance.sakit],
                ['Izin', student.attendance.izin],
                ['Tanpa Keterangan', student.attendance.alpha],
              ] as const
            ).map(([label, days]) => (
              <tr key={label}>
                <td>{label}</td>
                <td style={{ width: '40%' }} className="rp-c">{days} hari</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table>
          <thead>
            <tr>
              <th>Catatan Wali Kelas</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <div className="rp-box">{student.waliNote}</div>
                {decision && (
                  <p style={{ margin: '2mm 0 0', fontWeight: 700 }}>
                    Keputusan: {decision}
                    {student.decision.decisionDate && ` (${formatDateIDLong(student.decision.decisionDate)})`}
                  </p>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <table className="rp-block rp-keep">
        <thead>
          <tr>
            <th>Tanggapan Orang Tua/Wali Murid</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div className="rp-box">{student.parentNote}</div>
            </td>
          </tr>
        </tbody>
      </table>

      <div className="rp-sign rp-keep">
        <div>
          <p>&nbsp;</p>
          <p>Orang Tua Murid</p>
          <div className="rp-space" />
          <p>(................................)</p>
        </div>
        <div>
          <p>&nbsp;</p>
          <p>Kepala Sekolah</p>
          <div className="rp-space" />
          <p><u>{school?.principal || '................................'}</u></p>
          <small>NIP {school?.principalNip || '-'}</small>
        </div>
        <div>
          <p>{place ? `${place}, ` : ''}{formatDateID(data.raporDate || new Date())}</p>
          <p>Wali Kelas</p>
          <div className="rp-space" />
          <p><u>{classroom.homeroomTeacher !== '-' ? classroom.homeroomTeacher : '................................'}</u></p>
          <small>NIP {classroom.homeroomNip || '-'}</small>
        </div>
      </div>
    </article>
  )
}
