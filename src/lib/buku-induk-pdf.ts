/**
 * PDF Buku Induk Lengkap — FORMULIR RESMI 2 HALAMAN PER SISWA (jsPDF, dynamic import).
 *
 * Mengikuti formulir "BUKU INDUK SISWA" (A4 portrait):
 * 1. SAMPUL buku (biru muda senada isi: bingkai biru ganda, identitas sekolah rata kiri,
 *    judul besar beraksen, pil Tahun Pelajaran, kartu informasi, pita catatan bawah).
 * 2. Halaman 1 per siswa — header judul + NIS/NISN, lalu seksi:
 *    A. KETERANGAN SISWA (7 baris isian + pas foto 3×4)
 *    B. KETERANGAN ORANG TUA / WALI SISWA (ortu kandung + wali)
 *    C. PERKEMBANGAN SISWA (pendidikan sebelumnya: kelas I / pindahan)
 *    D. MENINGGALKAN SEKOLAH (tamat belajar / pindah ke sekolah lain)
 *    + catatan kaki "*) Coret yang tidak perlu".
 * 3. Halaman 2 per siswa — E. PRESTASI SISWA:
 *    1. Nilai Prestasi: tabel per Kelas 1–6 (Smt | mapel | Rata² | S | I | A; baris 1 & 2)
 *       — satu blok per tahun pelajaran; siswa tinggal kelas / tidak lulus
 *       mendapat blok tambahan bertanda "(mengulang)" tiap tahun pengulangan,
 *    2. Nilai Ijazah: No. Ijazah + tabel mapel (kolom Jml & Rata).
 * 4. Footer tiap halaman siswa: nama sekolah · NPSN (kiri) — "Halaman i dari n" (kanan).
 *    Pilihan ganda ("Laki-laki / Perempuan", "WNI / WNA") dicetak lengkap
 *    dan yang tidak berlaku DICORET — sesuai instruksi formulir.
 */
import type { ExportData, ExportStudent, ProgressRow } from '@/components/buku-induk/types'

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function isoToID(iso: string | null | undefined): string {
  if (!iso) return ''
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return iso
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`
}

/* ---- palet & metrik formulir (A4 portrait 210×297 mm) ---- */
const INK = '#1E293B'
const MUTED = '#64748B'
const FORM_BLUE = '#4A63C8' // banner seksi & aksen (biru formulir)
const HEAD_FILL = '#E8EBF7' // latar header tabel
const LINE_BLUE = '#C9D3EE' // garis isian & grid tabel

/* palet sampul — biru muda senada isi formulir */
const COVER_WASH = '#EDF1FB' // latar sampul
const COVER_DECO = '#DFE7F9' // ornamen lingkaran
const COVER_BAND = '#E3EAF9' // pita bawah sampul

const MARGIN = 15
const PHOTO_W = 26 // pas foto 3×4
const PHOTO_H = 34.5
const PT = 2.8346 // 1 pt dalam mm (72/25.4)

/** batas bawah konten (di atas footer) */
const CONTENT_BOTTOM = 297 - 20

type Doc = import('jspdf').jsPDF

/* ===================== API UTAMA ===================== */

export async function generateBukuIndukPdf(data: ExportData): Promise<void> {
  const [{ jsPDF }] = await Promise.all([import('jspdf')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  renderBukuIndukPdf(doc, data)

  const stamp = new Date().toISOString().slice(0, 10)
  doc.save(data.students.length ? `buku-induk-lengkap-${stamp}.pdf` : 'buku-induk-lengkap-kosong.pdf')
}

/** Render seluruh dokumen (sampul + formulir 2 halaman per siswa + footer). */
export function renderBukuIndukPdf(doc: Doc, data: ExportData): void {
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const students = [...data.students].sort((a, b) => {
    const na = Number(a.nis)
    const nb = Number(b.nis)
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb || a.nis.localeCompare(b.nis)
    return a.nis.localeCompare(b.nis)
  })

  if (!students.length) {
    drawEmptyPage(doc, data, pageW, pageH)
    return
  }

  drawCover(doc, data, pageW, pageH, students.length)

  const ranges: { start: number; end: number }[] = []
  students.forEach((s) => {
    doc.addPage()
    const start = doc.getNumberOfPages()
    drawFormPage1(doc, data, s, pageW, pageH)
    doc.addPage()
    drawFormPage2(doc, data, s, pageW, pageH)
    ranges.push({ start, end: doc.getNumberOfPages() })
  })

  drawFooters(doc, data, pageW, pageH, students, ranges)
}

/* ===================== HALAMAN 1 (SEKSI A–D) ===================== */

function drawFormPage1(doc: Doc, data: ExportData, s: ExportStudent, pageW: number, pageH: number): void {
  const cx = pageW / 2
  let y = 20

  /* ---- judul formulir ---- */
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(INK)
  doc.text('BUKU INDUK SISWA', cx, y, { align: 'center', charSpace: 1.2 })
  y += 6

  const schoolLine = schoolLineText(data)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(fitFontSize(doc, schoolLine, pageW - 2 * MARGIN, 8.2, 6.5))
  doc.setTextColor(MUTED)
  doc.text(schoolLine, cx, y, { align: 'center' })
  y += 3.6

  doc.setDrawColor(FORM_BLUE)
  doc.setLineWidth(0.7)
  doc.line(MARGIN, y, pageW - MARGIN, y)
  y += 4.6

  /* ---- NIS & NISN ---- */
  drawFieldLine(doc, y, { label: 'Nomor Induk Siswa', value: s.nis, lineEndX: pageW - MARGIN })
  y += 5.8
  drawFieldLine(doc, y, { label: 'Nomor Induk Siswa Nasional', value: s.nisn ?? '', lineEndX: pageW - MARGIN })
  y += 6.2

  /* ================= A. KETERANGAN SISWA ================= */
  y = drawBanner(doc, y, 'A.  KETERANGAN SISWA', pageW)

  const photoX = pageW - MARGIN - PHOTO_W
  const fieldEndA = photoX - 4
  /* jarak ekstra setelah banner: baris 1–7 dimulai lebih rendah agar
     nama siswa (font besar tebal) tidak menempel / menyentuh banner A */
  const row1Y = y + 4.6
  const rows: FieldSpec[] = [
    { label: '1. Nama Siswa', value: s.name, big: true },
    {
      label: '2. Jenis Kelamin',
      choices: [
        { text: 'Laki-laki', strike: s.gender === 'P' },
        { text: ' / ' },
        { text: 'Perempuan', strike: s.gender === 'L' },
        { text: ' *)' },
      ],
    },
    {
      label: '3. Tempat dan tanggal lahir',
      value: [s.birthPlace, isoToID(s.birthDate)].filter(Boolean).join(', '),
    },
    { label: '4. Agama', value: s.religion ?? '' },
    {
      label: '5. Kewarganegaraan',
      choices: [
        { text: 'WNI', strike: s.nationality === 'WNA' },
        { text: ' / ' },
        { text: 'WNA', strike: s.nationality !== 'WNA' },
        { text: ' Keturunan *)' },
      ],
    },
    { label: '6. Jumlah Saudara', value: s.siblings != null ? String(s.siblings) : '' },
    { label: '7. Alamat tempat tinggal', value: s.address ?? '' },
  ]
  let ry = row1Y
  for (const r of rows) {
    drawFieldLine(doc, ry, { ...r, lineEndX: fieldEndA })
    ry += 5.7
  }
  const photoBottom = row1Y + PHOTO_H
  y = Math.max(ry + 1, photoBottom + 2.6)

  /* pas foto 3×4 di kanan */
  drawPasFoto(doc, photoX, row1Y, s.photo)

  /* ================= B. ORANG TUA / WALI ================= */
  y = drawBanner(doc, y, 'B.  KETERANGAN ORANG TUA / WALI SISWA', pageW)

  const subLabelX = MARGIN + 8
  const deepX = MARGIN + 15
  y = drawSubHeader(doc, y, '1. Orang Tua Kandung')

  const ortu: FieldSpec[] = [
    { label: 'a. Nama Ayah', value: s.fatherName ?? '', labelX: subLabelX },
    { label: 'Pendidikan terakhir', value: s.fatherEducation ?? '', labelX: deepX },
    { label: 'Alamat', value: s.fatherAddress ?? '', labelX: deepX },
    { label: 'b. Nama Ibu', value: s.motherName ?? '', labelX: subLabelX },
    { label: 'Pendidikan terakhir', value: s.motherEducation ?? '', labelX: deepX },
    { label: 'Alamat', value: s.motherAddress ?? '', labelX: deepX },
  ]
  for (const r of ortu) {
    drawFieldLine(doc, y, { ...r, lineEndX: pageW - MARGIN })
    y += 5.5
  }

  y = drawSubHeader(doc, y, '2. Wali Siswa (jika ada)')
  const wali: FieldSpec[] = [
    { label: 'a. Nama', value: s.guardianName ?? '', labelX: subLabelX },
    { label: 'b. Hubungan Keluarga', value: s.guardianRelation ?? '', labelX: subLabelX },
    { label: 'c. Pendidikan terakhir', value: s.guardianEducation ?? '', labelX: subLabelX },
    { label: 'd. Pekerjaan', value: s.guardianJob ?? '', labelX: subLabelX },
  ]
  for (const r of wali) {
    drawFieldLine(doc, y, { ...r, lineEndX: pageW - MARGIN })
    y += 5.5
  }
  y += 0.5

  /* ================= C. PERKEMBANGAN SISWA ================= */
  y = drawBanner(doc, y, 'C.  PERKEMBANGAN SISWA', pageW)
  y = drawSubHeader(doc, y, '1. Pendidikan sebelumnya')

  y = drawSubHeader(doc, y, 'a. Menjadi siswa kelas I', MARGIN + 8)
  const isBaru = s.entryType !== 'pindahan'
  const aRows: FieldSpec[] = [
    {
      label: 'a.1. Asal Siswa',
      labelX: deepX,
      ...(isBaru && s.prevOrigin
        ? {
            choices: [
              { text: 'Rumah tangga', strike: s.prevOrigin !== 'Rumah tangga' },
              { text: ' / ' },
              { text: 'TK', strike: s.prevOrigin !== 'TK' },
              { text: ' / ' },
              { text: 'Play Group', strike: s.prevOrigin !== 'Play Group' },
              { text: ' *)' },
            ],
          }
        : { value: '' }),
    },
    { label: 'a.2. Nama TK', value: isBaru ? s.prevSchoolName ?? '' : '', labelX: deepX },
    { label: 'a.3. Alamat TK', value: isBaru ? s.prevSchoolAddress ?? '' : '', labelX: deepX },
  ]
  for (const r of aRows) {
    drawFieldLine(doc, y, { ...r, lineEndX: pageW - MARGIN })
    y += 5.5
  }

  y = drawSubHeader(doc, y, 'b. Pindahan dari sekolah lain', MARGIN + 8)
  const bRows: FieldSpec[] = [
    { label: 'b.1. Nama Sekolah', value: !isBaru ? s.prevTransferSchool ?? '' : '', labelX: deepX },
    { label: 'b.2. Dari Kelas', value: !isBaru && s.prevTransferClass ? `Kelas ${s.prevTransferClass}` : '', labelX: deepX },
    {
      label: 'b.3. Diterima tanggal / di kelas',
      value: !isBaru
        ? [isoToID(s.entryDate), s.entryClass ? `Kelas ${s.entryClass}` : ''].filter(Boolean).join(' / ')
        : '',
      labelX: deepX,
    },
  ]
  for (const r of bRows) {
    drawFieldLine(doc, y, { ...r, lineEndX: pageW - MARGIN })
    y += 5.5
  }
  y += 0.5

  /* ================= D. MENINGGALKAN SEKOLAH ================= */
  y = drawBanner(doc, y, 'D.  MENINGGALKAN SEKOLAH', pageW)

  y = drawSubHeader(doc, y, '1. Tamat Belajar')
  const d1: FieldSpec[] = [
    { label: 'a. Tahun', value: s.graduateYear ? String(s.graduateYear) : '' },
    { label: 'b. Melanjutkan ke Sekolah', value: s.nextSchool ?? '' },
  ]
  for (const r of d1) {
    drawFieldLine(doc, y, { ...r, lineEndX: pageW - MARGIN })
    y += 5.5
  }

  y = drawSubHeader(doc, y, '2. Pindah ke sekolah lain')
  const d2: FieldSpec[] = [
    {
      label: 'a. Nama Sekolah',
      value: [s.transferSchool, s.transferYear ? `(${s.transferYear})` : ''].filter(Boolean).join(' '),
    },
    { label: 'b. Dari Kelas', value: s.transferFromClass ? `Kelas ${s.transferFromClass}` : '' },
    {
      label: 'c. Diterima tanggal / di kelas',
      value: [isoToID(s.transferAcceptDate), s.transferAcceptClass ? `Kelas ${s.transferAcceptClass}` : '']
        .filter(Boolean)
        .join(' / '),
    },
  ]
  for (const r of d2) {
    drawFieldLine(doc, y, { ...r, lineEndX: pageW - MARGIN })
    y += 5.5
  }

  /* ---- catatan kaki formulir ---- */
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(6.8)
  doc.setTextColor(MUTED)
  doc.text('*)  Coret yang tidak perlu', MARGIN, Math.min(y + 3.4, pageH - 14))
}

/* ===================== HALAMAN 2 (SEKSI E) ===================== */

function drawFormPage2(doc: Doc, data: ExportData, s: ExportStudent, pageW: number, pageH: number): void {
  let y = 20

  y = drawBanner(doc, y, 'E.  PRESTASI SISWA', pageW)

  /* ---- 1. Nilai Prestasi ---- */
  y = drawSubHeaderBold(doc, y, '1. Nilai Prestasi', pageW)

  const attMap = new Map<string, { sick: number; permit: number; absent: number }>()
  for (const a of s.attendance) attMap.set(`${a.classLevel}-${a.semester}-${a.academicYear}`, a)

  const progressMap = new Map<number, ProgressRow>()
  for (const p of s.progress) progressMap.set(p.classLevel, p)

  /* satu blok per (tingkat kelas, tahun pelajaran) — siswa yang tinggal
     kelas / tidak lulus mendapat daftar nilai tersendiri untuk tiap tahun
     pengulangan; tingkat tanpa data tetap dicetak sebagai formulir kosong */
  const blocks: { level: number; year: string; records: typeof s.history; repeat: boolean }[] = []
  for (let level = 1; level <= 6; level++) {
    const levelRecords = s.history.filter((h) => h.classLevel === level)
    const years = [...new Set(levelRecords.map((h) => h.academicYear))].sort()
    if (!years.length) {
      blocks.push({
        level,
        year: progressMap.get(level)?.academicYear ?? '',
        records: [],
        repeat: false,
      })
      continue
    }
    years.forEach((yr, i) => {
      blocks.push({
        level,
        year: yr,
        records: levelRecords.filter((h) => h.academicYear === yr),
        repeat: i > 0,
      })
    })
  }

  for (const b of blocks) {
    const { level, year } = b
    const classRecords = b.records
    const subjects = subjectsForLevel(classRecords, year, data.subjectsByYear)

    /* blok: label 5.5 + tabel (header ≤2 baris + 2 baris) + jarak */
    const tableH = estimateTableH(subjects)
    if (y + 5.5 + tableH > CONTENT_BOTTOM) {
      doc.addPage()
      y = drawContinuationHeader(doc, s, pageW)
    }

    /* baris label kelas — blok pengulangan ditandai "mengulang" */
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.8)
    doc.setTextColor(INK)
    doc.text(
      `Kelas ${level} · TA ${year || '........'}${b.repeat ? '  (mengulang)' : ''}`,
      MARGIN,
      y + 2.4
    )
    y += 5.4

    /* tabel: Smt | mapel | Rata² | S | I | A — jumlah kolom mapel mengikuti
       mata pelajaran yang ada (master mapel tahun pelajaran kelas tsb.) */
    const fixedW = 9 + 11 + 3 * 7 // Smt + Rata² + S/I/A
    const nCols = subjects.length > 0 ? subjects.length : 6 // formulir kosong: 6 kolom isian
    const share = (pageW - 2 * MARGIN - fixedW) / nCols
    const colWidths = [9, ...Array(nCols).fill(share), 11, 7, 7, 7]
    const headerNames = subjects.length > 0
      ? subjects
      : Array(nCols).fill('')
    const header = ['Smt', ...headerNames, 'Rata²', 'S', 'I', 'A']

    const tableRows: string[][] = [1, 2].map((smt) => {
      const values = subjects.map((name) => {
        const rec = classRecords.find((h) => h.semester === smt && h.subject === name)
        if (rec && rec.score != null) return String(rec.score)
        // ada kolom mapel kelas ini tapi semester ini kosong → tanda *
        const other = classRecords.find((h) => h.subject === name && h.score != null)
        return other ? '*' : ''
      })
      while (values.length < nCols) values.push('')
      const filled = subjects
        .map((name) => classRecords.find((h) => h.semester === smt && h.subject === name)?.score)
        .filter((v): v is number => v != null)
      const rata = filled.length ? (filled.reduce((a, b) => a + b, 0) / filled.length).toFixed(1) : ''
      const att = attMap.get(`${level}-${smt}-${year}`)
      return [String(smt), ...values, rata, att ? String(att.sick) : '', att ? String(att.permit) : '', att ? String(att.absent) : '']
    })

    y = drawGridTable(doc, MARGIN, y, colWidths, header, tableRows) + 2.2
  }

  /* ---- legenda ---- */
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  doc.setTextColor(MUTED)
  doc.text(
    'S = Sakit  ·  I = Izin  ·  A = Tanpa Keterangan  ·  Rata² dari nilai terisi; * = ada nilai wajib yang kosong',
    MARGIN,
    y + 1.6
  )
  y += 7

  /* ---- 2. Nilai Ijazah ---- */
  y = drawSubHeaderBold(doc, y, '2. Nilai Ijazah', pageW)

  /* baris "No. Ijazah : …" rata kiri seperti formulir */
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.6)
  doc.setTextColor(INK)
  doc.text('No. Ijazah', MARGIN + 2, y + 1.8)
  const colonX2 = MARGIN + 2 + doc.getTextWidth('No. Ijazah') + 1.2
  doc.text(':', colonX2, y + 1.8)
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.line(colonX2 + 2.6, y + 3.3, pageW - MARGIN, y + 3.3)
  if (s.ijazahNumber) {
    doc.setFontSize(fitFontSize(doc, s.ijazahNumber, pageW - MARGIN - colonX2 - 4, 8.6, 6.2))
    doc.text(s.ijazahNumber, colonX2 + 4, y + 1.8)
  }
  y += 6.4

  let ijazah: Record<string, number> = {}
  try {
    ijazah = s.ijazahScores ? (JSON.parse(s.ijazahScores) as Record<string, number>) : {}
  } catch {
    ijazah = {}
  }
  const ijEntries = Object.entries(ijazah).filter(([, v]) => Number.isFinite(Number(v)))
  if (ijEntries.length) {
    const names = orderSubjectNames(
      ijEntries.map(([n]) => n),
      data.subjectsByYear
    )
    const values = names.map((n) => String(Number(ijazah[n]).toFixed(1)))
    const nums = names.map((n) => Number(ijazah[n]))
    const jml = nums.reduce((a, b) => a + b, 0)
    const rata = (jml / nums.length).toFixed(1)
    const fixedW = 13 + 13
    const share = (pageW - 2 * MARGIN - fixedW) / names.length
    y = drawGridTable(
      doc,
      MARGIN,
      y,
      [...names.map(() => share), 13, 13],
      [...names, 'Jml', 'Rata'],
      [[...values, jml.toFixed(1), rata]]
    )
  } else {
    /* kosong → kolom isian polos seperti formulir */
    const fixedW = 13 + 13
    const share = (pageW - 2 * MARGIN - fixedW) / 4
    y = drawGridTable(
      doc,
      MARGIN,
      y,
      [share, share, share, share, 13, 13],
      ['', '', '', '', 'Jml', 'Rata'],
      [['', '', '', '', '', '']]
    )
  }
}

/* ===================== ELEMEN FORMULIR ===================== */

interface FieldSpec {
  label: string
  /** nilai tercetak di atas garis (kosong = garis saja) */
  value?: string
  /** pilihan tercetak lengkap; segmen { strike: true } dicoret */
  choices?: { text: string; strike?: boolean }[]
  labelX?: number
  /** nilai ditonjolkan: font lebih besar & tebal (mis. nama siswa) */
  big?: boolean
}

/** Satu baris isian formulir: label rata-kiri : nilai di atas garis biru muda. */
function drawFieldLine(doc: Doc, y: number, spec: FieldSpec & { lineEndX: number }): void {
  const colonX = MARGIN + 55
  const labelX = spec.labelX ?? MARGIN + 2
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(INK)
  /* label rata kiri — panjang berlebih dikecilkan agar tidak menabrak titik dua */
  doc.setFontSize(fitFontSize(doc, spec.label, colonX - labelX - 2.6, 8.6, 6.4))
  doc.text(spec.label, labelX, y)
  doc.text(':', colonX - 0.2, y)

  const lineStart = colonX + 2.6
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.line(lineStart, y + 1.5, spec.lineEndX, y + 1.5)

  if (spec.choices) {
    drawChoiceSegments(doc, lineStart + 1.4, y, spec.choices)
  } else if (spec.value) {
    const maxW = spec.lineEndX - lineStart - 2
    if (spec.big) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(fitFontSize(doc, spec.value, maxW, 11, 6.8))
      doc.text(spec.value, lineStart + 1.4, y)
    } else {
      doc.setFontSize(fitFontSize(doc, spec.value, maxW, 8.6, 6.2))
      doc.text(spec.value, lineStart + 1.4, y)
    }
  }
}

/** Cetak rangkaian segmen teks; segmen bertanda strike dicoret garis tengah. */
function drawChoiceSegments(doc: Doc, x: number, y: number, segments: { text: string; strike?: boolean }[]): void {
  let cx = x
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(INK)
  for (const seg of segments) {
    doc.text(seg.text, cx, y)
    const w = doc.getTextWidth(seg.text)
    if (seg.strike) {
      doc.setDrawColor(INK)
      doc.setLineWidth(0.3)
      doc.line(cx, y - 0.95, cx + w, y - 0.95)
    }
    cx += w
  }
}

/** Banner seksi formulir: bar biru penuh lebar + teks putih tebal. */
function drawBanner(doc: Doc, y: number, text: string, pageW: number): number {
  doc.setFillColor(FORM_BLUE)
  doc.rect(MARGIN, y, pageW - 2 * MARGIN, 5.4, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.6)
  doc.setTextColor('#FFFFFF')
  doc.text(text, MARGIN + 2.6, y + 3.7)
  return y + 5.4 + 2.6
}

/** Sub-judul bertingkat ("1. Orang Tua Kandung", "a. Menjadi siswa kelas I", dst.) */
function drawSubHeader(doc: Doc, y: number, text: string, indent = MARGIN + 2): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.2)
  doc.setTextColor(INK)
  doc.text(text, indent, y + 1.8)
  return y + 5.2
}

/** Sub-judul bernomor di atas garis ("1. Nilai Prestasi") */
function drawSubHeaderBold(doc: Doc, y: number, text: string, pageW: number): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(FORM_BLUE)
  doc.text(text, MARGIN, y + 2)
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.25)
  doc.line(MARGIN, y + 3.6, pageW - MARGIN, y + 3.6)
  return y + 6.4
}

/** Header kecil halaman lanjutan seorang siswa. */
function drawContinuationHeader(doc: Doc, s: ExportStudent, pageW: number): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.6)
  doc.setTextColor(INK)
  doc.text('BUKU INDUK SISWA — LANJUTAN', MARGIN, MARGIN + 3)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(MUTED)
  doc.text(`${s.name} · NIS ${s.nis}`, pageW - MARGIN, MARGIN + 3, { align: 'right' })
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, MARGIN + 6.4, pageW - MARGIN, MARGIN + 6.4)
  return MARGIN + 11
}

/** Pas foto 3×4 dengan bingkai; tanpa foto → kotak putus-putus bertulis "Foto 3 × 4". */
function drawPasFoto(doc: Doc, x: number, y: number, photo?: string | null): void {
  if (photo) {
    try {
      doc.addImage(photo, /^data:image\/png/i.test(photo) ? 'PNG' : 'JPEG', x, y, PHOTO_W, PHOTO_H)
      doc.setDrawColor(LINE_BLUE)
      doc.setLineWidth(0.3)
      doc.rect(x, y, PHOTO_W, PHOTO_H)
      return
    } catch {
      /* foto tidak terbaca → kotak kosong */
    }
  }
  doc.setDrawColor(MUTED)
  doc.setLineWidth(0.25)
  doc.setLineDashPattern([1.4, 1.1], 0)
  doc.rect(x, y, PHOTO_W, PHOTO_H)
  doc.setLineDashPattern([], 0)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(6.2)
  doc.setTextColor(MUTED)
  doc.text('Foto 3 × 4', x + PHOTO_W / 2, y + PHOTO_H / 2 + 1, { align: 'center' })
}

/** Grid tabel formulir: header berlatar lavender + baris data; garis tipis biru muda. */
function drawGridTable(
  doc: Doc,
  x: number,
  y: number,
  colWidths: number[],
  header: string[],
  rows: string[][]
): number {
  const headerFont = 6
  const cellFont = 6.4
  const pad = 1.05
  const lineH = (size: number) => (size / PT) * 1.18

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(headerFont)
  const headerLines = header.map((h, i) => (h ? wrapText(doc, h, colWidths[i] - 2 * pad) : ['']))
  const headerLineCount = Math.max(1, ...headerLines.map((l) => l.length))
  const headerH = headerLineCount * lineH(headerFont) + 2 * pad
  const rowH = lineH(cellFont) + 2 * pad
  const totalW = colWidths.reduce((a, b) => a + b, 0)
  const totalH = headerH + rows.length * rowH

  /* isian header & garis */
  doc.setFillColor(HEAD_FILL)
  doc.rect(x, y, totalW, headerH, 'F')
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.2)
  doc.rect(x, y, totalW, totalH)
  doc.line(x, y + headerH, x + totalW, y + headerH)
  let cx = x
  for (let i = 1; i < colWidths.length; i++) {
    cx += colWidths[i - 1]
    doc.line(cx, y, cx, y + totalH)
  }
  for (let r = 1; r <= rows.length; r++) {
    doc.line(x, y + headerH + r * rowH, x + totalW, y + headerH + r * rowH)
  }

  /* teks header (biru tebal, terpusat, bisa 2 baris) */
  doc.setTextColor(FORM_BLUE)
  cx = x
  header.forEach((_, i) => {
    const lines = headerLines[i]
    lines.forEach((ln, li) => {
      doc.text(ln, cx + colWidths[i] / 2, y + pad + lineH(headerFont) * (li + 0.72), { align: 'center' })
    })
    cx += colWidths[i]
  })

  /* teks sel (terpusat) */
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(cellFont)
  doc.setTextColor(INK)
  rows.forEach((row, r) => {
    cx = x
    row.forEach((cell, i) => {
      if (cell) doc.text(cell, cx + colWidths[i] / 2, y + headerH + r * rowH + rowH / 2 + cellFont / PT / 2 * 0.62, { align: 'center' })
      cx += colWidths[i]
    })
  })

  return y + totalH
}

/* ===================== SAMPUL ===================== */

function schoolLineText(data: ExportData): string {
  const sc = data.school
  const parts = [sc.address, sc.city].filter(Boolean).join(', ')
  return [sc.name.toUpperCase(), parts].filter(Boolean).join(' · ')
}

/**
 * SAMPUL biru muda (senada isi formulir), rata kiri agar nyaman dibaca:
 * bingkai biru ganda + latar lembut, identitas sekolah gaya kop di kiri,
 * judul besar berbar aksen + ornamen lingkaran, pil Tahun Pelajaran,
 * kartu informasi label:nilai rata kiri, dan pita catatan di bawah.
 */
function drawCover(doc: Doc, data: ExportData, pageW: number, pageH: number, totalStudents: number): void {
  const sc = data.school
  const left = 24
  const right = pageW - 24

  /* latar biru muda di dalam bingkai ganda biru */
  doc.setFillColor(COVER_WASH)
  doc.rect(12.5, 12.5, pageW - 25, pageH - 25, 'F')
  doc.setDrawColor(FORM_BLUE)
  doc.setLineWidth(0.9)
  doc.rect(10, 10, pageW - 20, pageH - 20)
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.rect(12.5, 12.5, pageW - 25, pageH - 25)

  /* ---- identitas sekolah rata kiri (kop) ---- */
  let y = 30
  const textX = left + (sc.kopLogo ? 30 : 0)
  if (sc.kopLogo) {
    try {
      const fmt = /^data:image\/png/i.test(sc.kopLogo) ? 'PNG' : 'JPEG'
      doc.addImage(sc.kopLogo, fmt, left, y - 3, 24, 24)
    } catch {
      /* logo rusak → lewati */
    }
  }

  if (sc.kopLine1) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(fitFontSize(doc, sc.kopLine1.toUpperCase(), right - textX, 9.5, 7))
    doc.setTextColor(INK)
    doc.text(sc.kopLine1.toUpperCase(), textX, y + 2.6, { charSpace: 0.3 })
    y += 5.6
  }
  if (sc.kopLine2) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(fitFontSize(doc, sc.kopLine2.toUpperCase(), right - textX, 10, 7.2))
    doc.setTextColor(INK)
    doc.text(sc.kopLine2.toUpperCase(), textX, y + 2.6, { charSpace: 0.3 })
    y += 6.2
  }

  const schoolName = (sc.kopLine3 || sc.name).toUpperCase()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(fitFontSize(doc, schoolName, right - textX, 16, 10))
  doc.setTextColor(FORM_BLUE)
  doc.text(schoolName, textX, y + 6.4)
  y += 11

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(MUTED)
  const addr = sc.kopAddress || [sc.address, sc.city, sc.province].filter(Boolean).join(', ')
  if (addr) {
    doc.setFontSize(fitFontSize(doc, addr, right - textX, 8.6, 6.4))
    doc.text(addr, textX, y + 2.2)
    y += 4.8
  }
  const contact = sc.kopContact || (sc.npsn ? `NPSN ${sc.npsn}` : '')
  if (contact) {
    doc.setFontSize(fitFontSize(doc, contact, right - textX, 8.6, 6.4))
    doc.text(contact, textX, y + 2.2)
    y += 4.8
  }

  const identityBottom = sc.kopLogo ? Math.max(y, 27 + 24) : y

  /* garis aksen: segmen biru tebal di kiri + garis tipis biru muda penuh */
  const ruleY = identityBottom + 6.5
  doc.setFillColor(FORM_BLUE)
  doc.rect(left, ruleY, 46, 1.9, 'F')
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.line(left, ruleY + 3.6, right, ruleY + 3.6)

  /* ---- blok judul rata kiri + ornamen lingkaran biru muda ---- */
  const tY = ruleY + 46
  doc.setFillColor(COVER_DECO)
  doc.circle(right - 28, tY + 2, 25, 'F')
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.35)
  doc.circle(right - 28, tY + 2, 25, 'S')
  doc.circle(right - 14, tY + 15, 7.5, 'S')
  doc.setFillColor(FORM_BLUE)
  doc.circle(right - 14, tY + 15, 2.2, 'F')

  doc.setFillColor(FORM_BLUE)
  doc.rect(left, tY - 10, 3.4, 36.5, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(29)
  doc.setTextColor(FORM_BLUE)
  doc.text('BUKU INDUK', left + 8.5, tY, { charSpace: 2 })
  doc.setFontSize(13.5)
  doc.setTextColor(INK)
  doc.text('SISWA SEKOLAH DASAR', left + 8.5, tY + 11.2, { charSpace: 1.3 })

  /* pil Tahun Pelajaran */
  const pillY = tY + 17.5
  doc.setFontSize(10)
  const taTxt = `Tahun Pelajaran ${sc.academicYear}`
  const taW = doc.getTextWidth(taTxt) + 11
  doc.setFillColor(HEAD_FILL)
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.roundedRect(left + 8.5, pillY, taW, 8.6, 2.6, 2.6, 'FD')
  doc.setTextColor(FORM_BLUE)
  doc.text(taTxt, left + 14, pillY + 5.8)

  /* ---- kartu informasi label:nilai rata kiri ---- */
  const pairs: [string, string][] = [['Jumlah Siswa', String(totalStudents)]]
  pairs.push(['Sumber', 'Sistem Lahseko'])
  pairs.push(['Dicetak', isoToID(new Date().toISOString().slice(0, 10))])

  const rowH = 9
  const cardW = 98
  const cardH = (pairs.length - 1) * rowH + 10.4
  const pillBottom = pillY + 8.6
  const bandTop = pageH - 42
  let cardY = pillBottom + Math.max(16, Math.min(30, (bandTop - 6 - pillBottom - cardH) / 2))
  cardY = Math.min(cardY, bandTop - 6 - cardH)

  doc.setFillColor('#FFFFFF')
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.35)
  doc.roundedRect(left, cardY, cardW, cardH, 3, 3, 'FD')
  pairs.forEach(([label, value], i) => {
    const by = cardY + 7.2 + i * rowH
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.8)
    doc.setTextColor(MUTED)
    doc.text(label, left + 6, by)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(fitFontSize(doc, value, cardW - 42 - 6, 9.5, 6.5))
    doc.setTextColor(INK)
    doc.text(value, left + 42, by)
  })

  /* ---- blok tanda tangan kepala sekolah (kanan bawah) ---- */
  if (sc.principal) {
    const sigX = right
    const sigBottom = bandTop - 9.5
    const dateLine = [sc.city, isoToID(new Date().toISOString().slice(0, 10))].filter(Boolean).join(', ')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(INK)
    doc.text(dateLine, sigX, sigBottom - 27, { align: 'right' })
    doc.text('Kepala Sekolah,', sigX, sigBottom - 21, { align: 'right' })
    /* garis putus-putus halus sebagai tempat tanda tangan */
    doc.setDrawColor(LINE_BLUE)
    doc.setLineWidth(0.25)
    doc.setLineDashPattern([1.2, 1], 0)
    doc.line(sigX - 42, sigBottom - 5, sigX, sigBottom - 5)
    doc.setLineDashPattern([], 0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(fitFontSize(doc, sc.principal, 72, 9.5, 7))
    doc.text(sc.principal, sigX, sigBottom, { align: 'right' })
    doc.setDrawColor(INK)
    doc.setLineWidth(0.3)
    doc.line(sigX - doc.getTextWidth(sc.principal), sigBottom + 1.6, sigX, sigBottom + 1.6)
  }

  /* ---- pita bawah berisi catatan dokumen ---- */
  doc.setFillColor(COVER_BAND)
  doc.rect(12.5, bandTop, pageW - 25, pageH - bandTop - 12.5, 'F')
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.3)
  doc.line(12.5, bandTop, pageW - 12.5, bandTop)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7.8)
  doc.setTextColor(MUTED)
  doc.text('Dokumen resmi sekolah — siswa diurutkan dari NIS terkecil ke terbesar', left, bandTop + 11)
}

/* ===================== FOOTER ===================== */

function drawFooters(
  doc: Doc,
  data: ExportData,
  pageW: number,
  pageH: number,
  students: ExportStudent[],
  ranges: { start: number; end: number }[]
): void {
  const sc = data.school

  // footer fleksibel: identitas sekolah · nama anak · NIS (mengikuti siswa tiap rentang halaman)
  ranges.forEach((range, idx) => {
    const s = students[idx]
    const schoolPart = sc.name.toUpperCase()
    const studentPart = s ? `| ${s.name.toUpperCase()} ` : ''
    const nisPart = s ? `| NIS ${s.nis} ` : ''
    const leftTxt = `${schoolPart} ${studentPart}${nisPart}`.trim()
    const n = range.end - range.start + 1
    for (let p = range.start; p <= range.end; p++) {
      doc.setPage(p)
      doc.setDrawColor(LINE_BLUE)
      doc.setLineWidth(0.25)
      doc.line(MARGIN, pageH - 11.5, pageW - MARGIN, pageH - 11.5)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.6)
      doc.setTextColor(MUTED)
      doc.text(clipText(doc, leftTxt, pageW - 2 * MARGIN - 42), MARGIN, pageH - 7.6)
      doc.text(`Halaman ${p - range.start + 1} dari ${n}`, pageW - MARGIN, pageH - 7.6, { align: 'right' })
    }
  })
}

/* ===================== HALAMAN KOSONG ===================== */

function drawEmptyPage(doc: Doc, data: ExportData, pageW: number, pageH: number): void {
  const cx = pageW / 2
  const cy = pageH / 2
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(INK)
  doc.text(data.school.name.toUpperCase(), cx, cy - 30, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(MUTED)
  const schoolLine = [data.school.address, data.school.city, data.school.province].filter(Boolean).join(', ')
  if (schoolLine) doc.text(schoolLine, cx, cy - 24.5, { align: 'center' })
  if (data.school.npsn) doc.text(`NPSN: ${data.school.npsn}`, cx, cy - 20, { align: 'center' })
  doc.setDrawColor(LINE_BLUE)
  doc.setLineWidth(0.5)
  doc.line(cx - 40, cy - 14, cx + 40, cy - 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(INK)
  doc.text('Tidak ada siswa pada filter ini.', cx, cy - 3, { align: 'center' })
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(8.5)
  doc.setTextColor(MUTED)
  doc.text('Ubah filter status, kelas, atau tahun lalu ulangi export PDF.', cx, cy + 3.5, { align: 'center' })
}

/* ===================== UTIL ===================== */

/** Mapel unik suatu kelas, urut sesuai master mapel tahun pelajaran terkait. */
function uniqueSubjects(
  records: { subject: string; academicYear: string; score: number | null }[],
  subjectsByYear: ExportData['subjectsByYear']
): string[] {
  const year = records[0]?.academicYear ?? ''
  const order = subjectsByYear[year] ?? []
  const names = [...new Set(records.map((r) => r.subject))]
  const idx = (n: string) => {
    const i = order.findIndex((o) => o.name === n)
    return i < 0 ? 999 : i
  }
  return names.sort((a, b) => idx(a) - idx(b) || a.localeCompare(b, 'id'))
}

/**
 * Kolom mapel tabel prestasi untuk satu tingkat kelas — sesuai mata pelajaran
 * yang ada: daftar master mapel tahun pelajaran kelas tsb. (lengkap walau belum
 * ada nilai), ditambah mapel ekstra yang hanya tercatat di data siswa.
 */
function subjectsForLevel(
  records: { subject: string; academicYear: string; score: number | null }[],
  year: string,
  subjectsByYear: ExportData['subjectsByYear']
): string[] {
  const master = (subjectsByYear[year] ?? []).map((m) => m.name)
  const own = uniqueSubjects(records, subjectsByYear)
  if (!master.length) return own
  if (!own.length) return master
  return [...master, ...own.filter((n) => !master.includes(n))]
}

/** Urutkan nama mapel sesuai master mapel tahun terakhir. */
function orderSubjectNames(names: string[], subjectsByYear: ExportData['subjectsByYear']): string[] {
  const latest = Object.keys(subjectsByYear).sort().pop()
  const order = subjectsByYear[latest ?? ''] ?? []
  const idx = (n: string) => {
    const i = order.findIndex((o) => o.name === n)
    return i < 0 ? 999 : i
  }
  return [...names].sort((a, b) => idx(a) - idx(b) || a.localeCompare(b, 'id'))
}

/** Estimasi tinggi tabel prestasi (header bisa 2 baris) dalam mm. */
function estimateTableH(subjects: string[]): number {
  // header 1–2 baris (6pt) + 2 baris data (6.4pt) + padding
  const headerLines = subjects.some((s) => s.length > 14) ? 2 : 1
  return headerLines * (6 / PT) * 1.18 + 2.1 + 2 * ((6.4 / PT) * 1.18 + 2.1) + 1
}

/** Pecah teks ke beberapa baris agar muat maxW (font aktif). */
function wrapText(doc: Doc, text: string, maxW: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w
    if (doc.getTextWidth(cand) <= maxW || !cur) cur = cand
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines
}

/** Kecilkan ukuran font (langkah 0.5) sampai teks muat maxW; kembalikan ukuran akhir. */
function fitFontSize(doc: Doc, text: string, maxW: number, start: number, min: number): number {
  let size = start
  while (size > min) {
    doc.setFontSize(size)
    if (doc.getTextWidth(text) <= maxW) return size
    size -= 0.5
  }
  doc.setFontSize(min)
  return min
}

/** Potong teks dengan elipsis bila melebihi maxW (lebar diukur dengan font aktif). */
function clipText(doc: Doc, txt: string, maxW: number): string {
  if (doc.getTextWidth(txt) <= maxW) return txt
  let t = txt
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > maxW) t = t.slice(0, -1)
  return `${t}…`
}
