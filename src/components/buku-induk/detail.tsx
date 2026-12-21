'use client'

import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Pencil,
  UserRound,
  Cake,
  Phone,
  MapPin,
  GraduationCap,
  Heart,
  BookOpen,
  CalendarDays,
  School,
  UserMinus,
  FileSpreadsheet,
  Church,
  Users,
  TrendingUp,
  Trophy,
  BadgeCheck,
} from 'lucide-react'
import { apiGet } from '@/lib/api'
import { formatDateID, getInitials, avatarColor } from '@/lib/format'
import { EmptyState, ModuleLoading } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  buildSemesterHistory,
  displayStatus,
  STATUS_BADGE,
  type StudentDetail,
  type BukuStudent,
} from '@/components/buku-induk/types'

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
}
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

/** Detail siswa: biodata, status, keluarga, riwayat akademik & kehadiran per semester */
export function StudentDetailView({
  id,
  onBack,
  onEdit,
}: {
  id: number
  onBack: () => void
  onEdit: (s: BukuStudent) => void
}) {
  const detailQ = useQuery({
    queryKey: ['student-detail', id],
    queryFn: () => apiGet<StudentDetail>(`/students/${id}`),
  })

  if (detailQ.isLoading) return <ModuleLoading />

  if (detailQ.isError || !detailQ.data) {
    return (
      <EmptyState
        icon={GraduationCap}
        title="Siswa tidak ditemukan"
        desc="Data mungkin sudah dihapus."
        action={
          <Button variant="outline" onClick={onBack} className="rounded-xl">
            Kembali
          </Button>
        }
      />
    )
  }

  const s = detailQ.data
  const history = buildSemesterHistory(s)
  const historyCount = s.gradeRecords.length
  const avgScore = historyCount
    ? Math.round((s.gradeRecords.reduce((a, g) => a + (g.score ?? 0), 0) / historyCount) * 10) / 10
    : null

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      {/* Kepala halaman */}
      <motion.div variants={item} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          variant="outline"
          size="sm"
          onClick={onBack}
          className="h-9 w-fit gap-1.5 rounded-xl border-border bg-card"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Button>
        <div className="sm:ml-auto">
          <Button
            size="sm"
            onClick={() => onEdit(s)}
            className="h-9 gap-1.5 rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
          >
            <Pencil className="h-4 w-4" /> Edit Data
          </Button>
        </div>
      </motion.div>

      {/* Kartu identitas */}
      <motion.div variants={item} className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
        <div className="flex flex-col gap-4 bg-gradient-to-br from-blue-500 to-blue-600 p-5 sm:flex-row sm:items-center">
          <span
            className={cn(
              'flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-xl font-bold text-white shadow-md',
              !s.photo && 'bg-white/20 backdrop-blur-sm',
              !s.photo && avatarColor(s.name)
            )}
          >
            {s.photo ? (
               
              <img src={s.photo} alt={`Pas foto ${s.name}`} className="h-full w-full object-cover" />
            ) : (
              getInitials(s.name)
            )}
          </span>
          <div className="min-w-0 flex-1 text-white">
            <h2 className="truncate text-xl font-bold">{s.name}</h2>
            <p className="text-sm text-white/85">
              NIS {s.nis}
              {s.nisn ? ` · NISN ${s.nisn}` : ''}
              {s.classroom?.name ? ` · Kelas ${s.classroom.name}` : ''}
            </p>
            {/* Baris status: badge + info lanjutan di bawahnya */}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={cn('rounded-full bg-white/90 px-3 py-1 text-xs font-bold', s.status === 'Aktif' ? 'text-emerald-700' : s.status === 'Lulus' ? 'text-amber-700' : 'text-slate-600')}>
                {displayStatus(s.status)}
                {s.status === 'Lulus' && s.graduateYear ? ` ${s.graduateYear}` : ''}
              </span>
              {s.status === 'Lulus' && s.nextSchool && (
                <span className="flex items-center gap-1 text-xs text-white/90">
                  <School className="h-3.5 w-3.5" /> {s.nextSchool}
                </span>
              )}
              {(s.status === 'Mutasi' || s.transferYear) && s.transferSchool && (
                <span className="flex items-center gap-1 text-xs text-white/90">
                  <School className="h-3.5 w-3.5" /> {s.transferSchool}
                  {s.transferYear ? ` (${s.transferYear})` : ''}
                </span>
              )}
            </div>
          </div>
          {avgScore !== null && (
            <div className="shrink-0 rounded-2xl bg-white/15 px-4 py-3 text-center text-white backdrop-blur-sm">
              <p className="text-2xl font-bold leading-none">{avgScore}</p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-white/75">rata-rata riwayat</p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Biodata & keluarga */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <UserRound className="h-4 w-4 text-blue-600" /> Biodata
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <InfoRow icon={UserRound} label="Jenis Kelamin" value={s.gender === 'L' ? 'Laki-laki' : s.gender === 'P' ? 'Perempuan' : '—'} />
            <InfoRow icon={Cake} label="Tempat, Tgl Lahir" value={`${s.birthPlace ?? '—'}${s.birthDate ? `, ${formatDateID(s.birthDate)}` : ''}`} />
            <InfoRow icon={FileSpreadsheet} label="NIS / NISN" value={`${s.nis}${s.nisn ? ` / ${s.nisn}` : ' / —'}`} />
            <InfoRow icon={GraduationCap} label="Kelas" value={s.classroom?.name ? `Kelas ${s.classroom.name}` : '—'} />
            <InfoRow icon={Church} label="Agama" value={s.religion ?? '—'} />
            <InfoRow icon={Users} label="Kewarganegaraan / Saudara" value={`${s.nationality ?? 'WNI'}${s.siblings != null ? ` · ${s.siblings} saudara` : ''}`} />
            <InfoRow icon={MapPin} label="Alamat" value={s.address ?? '—'} full />
          </div>
        </motion.div>

        <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Heart className="h-4 w-4 text-rose-500" /> Data Keluarga
          </h3>
          <div className="space-y-2.5">
            <InfoRow icon={UserRound} label="Ayah" value={[s.fatherName, s.fatherEducation].filter(Boolean).join(' · ') || '—'} />
            <InfoRow icon={UserRound} label="Ibu" value={[s.motherName, s.motherEducation].filter(Boolean).join(' · ') || '—'} />
            {s.guardianName && (
              <InfoRow
                icon={UserRound}
                label="Wali"
                value={[s.guardianName, s.guardianRelation, s.guardianEducation, s.guardianJob].filter(Boolean).join(' · ')}
              />
            )}
            <InfoRow icon={Phone} label="Telepon" value={s.parentPhone ?? '—'} />
          </div>
          {(s.status === 'Lulus' || s.status === 'Mutasi') && (
            <div className="mt-4 space-y-2.5 border-t border-border/70 pt-4">
              {s.status === 'Lulus' && (
                <>
                  <InfoRow icon={GraduationCap} label="Tahun Lulus" value={s.graduateYear ? String(s.graduateYear) : '—'} />
                  <InfoRow icon={School} label="Sekolah Lanjutan" value={s.nextSchool ?? '—'} />
                </>
              )}
              {(s.status === 'Mutasi' || s.transferYear) && (
                <>
                  <InfoRow icon={UserMinus} label="Tahun Mutasi" value={s.transferYear ? String(s.transferYear) : '—'} />
                  <InfoRow icon={School} label="Sekolah Tujuan" value={s.transferSchool ?? '—'} />
                </>
              )}
            </div>
          )}
        </motion.div>
      </div>

      {/* Perkembangan & prestasi (formulir C & E) */}
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <TrendingUp className="h-4 w-4 text-blue-600" /> Perkembangan &amp; Prestasi
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <InfoRow
            icon={School}
            label="Pendidikan Sebelumnya"
            value={
              s.entryType === 'pindahan'
                ? `Pindahan${s.prevTransferSchool ? ` dari ${s.prevTransferSchool}` : ''}${s.prevTransferClass ? ` (kelas ${s.prevTransferClass})` : ''}`
                : `${s.prevOrigin ?? 'Siswa baru kelas I'}${s.prevSchoolName ? ` — ${s.prevSchoolName}` : ''}`
            }
          />
          {s.entryDate && (
            <InfoRow
              icon={CalendarDays}
              label="Diterima"
              value={`${formatDateID(s.entryDate)}${s.entryClass ? ` · kelas ${s.entryClass}` : ''}`}
            />
          )}
        </div>

        {/* Kemajuan kelas 1–6 */}
        <div className="mt-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Kemajuan Kelas</p>
          <div className="flex flex-wrap gap-1.5">
            {([1, 2, 3, 4, 5, 6] as const).map((level) => {
              const row = s.classProgress?.find((p) => p.classLevel === level)
              const label =
                row?.result === 'naik' ? 'Naik'
                : row?.result === 'tinggal' ? 'Tidak Naik'
                : row?.result === 'lulus' ? 'Lulus'
                : row?.result === 'tidak-lulus' ? 'Tidak Lulus'
                : null
              return (
                <span
                  key={level}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold',
                    label
                      ? row?.result === 'naik' || row?.result === 'lulus'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      : 'bg-muted text-muted-foreground'
                  )}
                  title={row?.decisionDate ? `Tanggal: ${formatDateID(row.decisionDate)}` : undefined}
                >
                  Kelas {level}
                  {row?.academicYear ? <span className="font-mono text-[10px] opacity-70">{row.academicYear}</span> : null}
                  {label ? <BadgeCheck className="h-3.5 w-3.5" /> : null}
                  {label ? <span>{label}</span> : <span className="opacity-60">belum ada</span>}
                </span>
              )
            })}
          </div>
        </div>

        {/* Nilai ijazah */}
        {(() => {
          let scores: Record<string, number> = {}
          try {
            scores = s.ijazahScores ? (JSON.parse(s.ijazahScores) as Record<string, number>) : {}
          } catch {
            scores = {}
          }
          const entries = Object.entries(scores)
          if (!s.ijazahNumber && !entries.length) return null
          const jml = entries.reduce((a, [, v]) => a + (Number(v) || 0), 0)
          const rata = entries.length ? jml / entries.length : 0
          return (
            <div className="mt-4 border-t border-border/70 pt-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Trophy className="h-3.5 w-3.5 text-amber-500" /> Nilai Ijazah {s.ijazahNumber ? `— No. ${s.ijazahNumber}` : ''}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {entries.map(([sub, val]) => (
                  <span key={sub} className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                    {sub}: {val}
                  </span>
                ))}
                {entries.length > 0 && (
                  <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                    Jml {jml.toFixed(1)} · Rata {rata.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
          )
        })()}
      </motion.div>

      {/* Riwayat akademik */}
      <motion.div variants={item} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <BookOpen className="h-4 w-4 text-brand-600" /> Riwayat Akademik & Kehadiran
            </h3>
            <p className="text-xs text-muted-foreground">
              {history.length} semester tercatat · urut kelas lalu semester · S = Sakit, I = Izin, A = Tanpa Keterangan
            </p>
          </div>
          <Badge variant="secondary" className="rounded-lg bg-brand-50 text-brand-700">
            <CalendarDays className="mr-1 h-3 w-3" /> {history.length} semester
          </Badge>
        </div>

        {history.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="Belum ada riwayat akademik"
            desc="Nilai akan muncul di sini setelah diimpor atau tercatat per semester."
            className="py-8"
          />
        ) : (
          <div className="space-y-5">
            {history.map((block) => (
              <div key={block.key}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                    Kelas {block.classLevel}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">Semester {block.semester}</span>
                  <span className="text-[11px] text-muted-foreground">TA {block.academicYear}</span>
                </div>

                {/* Tabel horizontal: mapel = kolom, nilai = baris, kehadiran menyatu dengan latar berbeda */}
                <div className="overflow-x-auto rounded-xl border border-border/70">
                  <table className="w-full min-w-max text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50 text-left">
                        <th className="w-20 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Baris</th>
                        {block.subjects.map((sub) => (
                          <th key={sub.name} className="min-w-[86px] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            {sub.name}
                          </th>
                        ))}
                        <th className="w-9 bg-amber-100/80 px-1.5 py-2 text-center text-[11px] font-bold text-amber-800" title="Sakit">S</th>
                        <th className="w-9 bg-amber-100/80 px-1.5 py-2 text-center text-[11px] font-bold text-amber-800" title="Izin">I</th>
                        <th className="w-9 bg-amber-100/80 px-1.5 py-2 text-center text-[11px] font-bold text-amber-800" title="Tanpa Keterangan">A</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-border/60">
                        <td className="bg-muted/30 px-3 py-2 text-xs font-semibold text-slate-600">Nilai</td>
                        {block.subjects.map((sub) => (
                          <td key={sub.name} className="px-3 py-2 text-center font-semibold text-slate-800">
                            {sub.score ?? <span className="text-muted-foreground/50">–</span>}
                          </td>
                        ))}
                        <td className="bg-amber-50/70 px-1.5 py-2 text-center text-xs font-semibold text-amber-800">
                          {block.attendance ? block.attendance.sick : '–'}
                        </td>
                        <td className="bg-amber-50/70 px-1.5 py-2 text-center text-xs font-semibold text-amber-800">
                          {block.attendance ? block.attendance.permit : '–'}
                        </td>
                        <td className="bg-amber-50/70 px-1.5 py-2 text-center text-xs font-semibold text-amber-800">
                          {block.attendance ? block.attendance.absent : '–'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
  full,
}: {
  icon: React.ElementType
  label: string
  value: string
  full?: boolean
}) {
  return (
    <div className={cn('rounded-xl border border-border/60 bg-background/50 px-3.5 py-2.5', full && 'sm:col-span-2')}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <Icon className="h-3 w-3" /> {label}
      </p>
      <p className="mt-0.5 text-sm font-medium text-slate-800">{value}</p>
    </div>
  )
}
