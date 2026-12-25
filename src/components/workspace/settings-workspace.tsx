'use client'

import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Image from 'next/image'
import { motion } from 'framer-motion'
import {
  School,
  CalendarRange,
  UserRound,
  Heart,
  Save,
  Loader2,
  RotateCcw,
  Lock,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPatch } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { avatarColor, getInitials } from '@/lib/format'
import { PageHeader } from '@/components/shared/page-header'
import { DataTransfer } from '@/components/shared/data-transfer'
import { EmptyState } from '@/components/shared/states'
import { UserAccountsSection } from '@/components/settings/user-accounts'
import { AdvanceYearSection } from '@/components/settings/advance-year-card'
import { KopSuratSection, type SchoolSettings } from '@/components/settings/kop-surat'
import { MobileNavSection } from '@/components/settings/mobile-nav-picker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DoodleSquiggle, HandwrittenText } from '@/components/ui/doodles'
import { cn } from '@/lib/utils'

/* ---------------- types & api ---------------- */

type ProfileForm = Pick<
  SchoolSettings,
  'name' | 'npsn' | 'address' | 'district' | 'city' | 'province' | 'phone' | 'email' | 'principal' | 'principalNip'
>
type YearForm = Pick<SchoolSettings, 'academicYear' | 'semester' | 'ppdbOpen' | 'ppdbAnnounce' | 'ppdbYear'>

function toProfileForm(s: SchoolSettings): ProfileForm {
  return {
    name: s.name,
    npsn: s.npsn ?? '',
    address: s.address ?? '',
    district: s.district ?? '',
    city: s.city ?? '',
    province: s.province ?? '',
    phone: s.phone ?? '',
    email: s.email ?? '',
    principal: s.principal ?? '',
    principalNip: s.principalNip ?? '',
  }
}

function toYearForm(s: SchoolSettings): YearForm {
  return {
    academicYear: s.academicYear,
    semester: s.semester,
    ppdbOpen: s.ppdbOpen,
    ppdbAnnounce: s.ppdbAnnounce ?? '',
    ppdbYear: s.ppdbYear ?? '',
  }
}

const ROLE_LABELS: Record<string, string> = {
  guru: 'Guru',
  admin: 'Admin Sekolah',
  operator: 'Operator Sekolah',
  kepsek: 'Kepala Sekolah',
}

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role.charAt(0).toUpperCase() + role.slice(1)
}

/* ---------------- workspace ---------------- */

export function SettingsWorkspace() {
  const queryClient = useQueryClient()
  const { user, updateUser } = useAuthUI()

  // Guru hanya melihat: Menu Bawah, Profil Saya, Tentang Lahseko
  // (pengaturan data sekolah disembunyikan demi keamanan data)
  const isGuru = user?.role === 'guru'

  const settingsQ = useQuery({
    queryKey: ['school'],
    queryFn: () => apiGet<SchoolSettings>('/settings'),
  })

  const [profileForm, setProfileForm] = useState<ProfileForm | null>(null)
  const [yearForm, setYearForm] = useState<YearForm | null>(null)
  const [userForm, setUserForm] = useState({ name: '', jabatan: '', phone: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingYear, setSavingYear] = useState(false)
  const [savingUser, setSavingUser] = useState(false)

  const data = settingsQ.data

  // initialize local form states once server data arrives
  useEffect(() => {
    if (data) {
      setProfileForm((f) => f ?? toProfileForm(data))
      setYearForm((f) => f ?? toYearForm(data))
    }
  }, [data])

  // initialize "Profil Saya" from the logged-in user (zustand)
  useEffect(() => {
    if (user) {
      setUserForm((f) =>
        f.name
          ? f
          : { name: user.name, jabatan: user.jabatan ?? '', phone: user.phone ?? '' }
      )
    }
  }, [user])

  const profileDirty =
    !!profileForm && !!data && JSON.stringify(profileForm) !== JSON.stringify(toProfileForm(data))
  const yearDirty =
    !!yearForm && !!data && JSON.stringify(yearForm) !== JSON.stringify(toYearForm(data))
  const userDirty =
    !!user &&
    userForm.name.trim() !== '' &&
    (userForm.name !== user.name ||
      userForm.jabatan !== (user.jabatan ?? '') ||
      userForm.phone !== (user.phone ?? ''))

  /* ---- save handlers ---- */
  async function handleSaveProfile() {
    if (!profileForm?.name.trim()) {
      toast.error('Nama sekolah wajib diisi')
      return
    }
    setSavingProfile(true)
    try {
      const updated = await apiPatch<SchoolSettings>('/settings', profileForm)
      setProfileForm(toProfileForm(updated))
      toast.success('Profil sekolah tersimpan', { description: profileForm.name })
      queryClient.invalidateQueries({ queryKey: ['school'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleSaveYear() {
    if (!yearForm) return
    const ta = yearForm.academicYear.trim()
    const m = ta.match(/^(\d{4})\/(\d{4})$/)
    if (!m) {
      toast.error('Format tahun ajaran tidak valid', {
        description: 'Gunakan format YYYY/YYYY, cth. 2025/2026',
      })
      return
    }
    if (Number(m[2]) !== Number(m[1]) + 1) {
      toast.error('Tahun ajaran harus berurutan', {
        description: `cth. ${m[1]}/${Number(m[1]) + 1}`,
      })
      return
    }
    setSavingYear(true)
    try {
      const updated = await apiPatch<SchoolSettings>('/settings', yearForm)
      setYearForm(toYearForm(updated))
      toast.success('Tahun ajaran & PPDB tersimpan', {
        description: `TA ${yearForm.academicYear} · Semester ${yearForm.semester} · PPDB ${
          yearForm.ppdbOpen ? 'dibuka' : 'ditutup'
        }`,
      })
      queryClient.invalidateQueries({ queryKey: ['school'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSavingYear(false)
    }
  }

  async function handleSaveUser() {
    if (!userForm.name.trim()) {
      toast.error('Nama wajib diisi')
      return
    }
    if (!user) return
    setSavingUser(true)
    try {
      const updated = await apiPatch<{ name: string; jabatan: string | null; phone: string | null }>(
        `/users/${user.id}`,
        { name: userForm.name.trim(), jabatan: userForm.jabatan.trim(), phone: userForm.phone.trim() }
      )
      updateUser({
        name: updated.name,
        jabatan: updated.jabatan,
        phone: updated.phone,
      })
      toast.success('Profil saya tersimpan', {
        description: 'Perubahan berlaku ke seluruh perangkat yang masuk dengan akun ini.',
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan profil')
    } finally {
      setSavingUser(false)
    }
  }

  return (
    <div>
      <PageHeader moduleKey="settings" subtitle="Kelola profil sekolah, tahun ajaran, dan preferensi Anda">
        {(user?.role === 'admin' || user?.role === 'operator') && <DataTransfer entity="school" label="Profil Sekolah" />}
      </PageHeader>

      {settingsQ.isError ? (
        <EmptyState
          icon={School}
          title="Gagal memuat pengaturan"
          desc="Periksa koneksi Anda lalu coba lagi."
          action={
            <Button
              onClick={() => settingsQ.refetch()}
              className="gap-1.5 rounded-xl bg-slate-600 hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" /> Coba Lagi
            </Button>
          }
        />
      ) : settingsQ.isLoading || !data || !profileForm || !yearForm ? (
        <div className="mx-auto max-w-3xl space-y-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl border border-border bg-muted/40"
              style={{ opacity: 1 - i * 0.15 }}
            />
          ))}
        </div>
      ) : (
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Profil sekolah & tahun ajaran — hanya untuk admin/operator/kepsek */}
          {!isGuru && (
            <>
          {/* ── Section 1: Profil Sekolah ── */}
          <SectionCard icon={School} title="Profil Sekolah" desc="Identitas resmi sekolah" index={0}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nama Sekolah *" className="sm:col-span-2">
                <Input
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, name: e.target.value } : f))}
                  placeholder="cth. SDN 3 Bandung"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="NPSN">
                <Input
                  value={profileForm.npsn}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, npsn: e.target.value } : f))}
                  placeholder="8 digit"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="No. Telepon">
                <Input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, phone: e.target.value } : f))}
                  placeholder="cth. 022-1234567"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Alamat" className="sm:col-span-2">
                <Textarea
                  value={profileForm.address}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, address: e.target.value } : f))}
                  placeholder="Alamat lengkap sekolah"
                  className="min-h-[64px] rounded-xl"
                />
              </Field>
              <Field label="Kecamatan">
                <Input
                  value={profileForm.district}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, district: e.target.value } : f))}
                  placeholder="cth. Coblong"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Kota / Kabupaten">
                <Input
                  value={profileForm.city}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, city: e.target.value } : f))}
                  placeholder="cth. Kota Bandung"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Provinsi">
                <Input
                  value={profileForm.province}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, province: e.target.value } : f))}
                  placeholder="cth. Jawa Barat"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Email Sekolah">
                <Input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((f) => (f ? { ...f, email: e.target.value } : f))}
                  placeholder="cth. info@sdn3bandung.sch.id"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Kepala Sekolah" className="sm:col-span-2">
                <div className="flex gap-2">
                  <Input
                    value={profileForm.principal}
                    onChange={(e) => setProfileForm((f) => (f ? { ...f, principal: e.target.value } : f))}
                    placeholder="Nama lengkap kepala sekolah"
                    className="h-10 rounded-xl"
                  />
                  <Input
                    value={profileForm.principalNip}
                    onChange={(e) => setProfileForm((f) => (f ? { ...f, principalNip: e.target.value } : f))}
                    placeholder="NIP"
                    className="h-10 w-[180px] shrink-0 rounded-xl font-mono text-sm"
                  />
                </div>
              </Field>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              {profileDirty && (
                <span className="text-xs text-muted-foreground">Ada perubahan belum disimpan</span>
              )}
              <Button
                onClick={handleSaveProfile}
                disabled={!profileDirty || savingProfile}
                className="h-10 gap-1.5 rounded-xl bg-slate-600 text-white shadow-lg shadow-slate-600/20 transition-all hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-xl hover:shadow-slate-600/25 disabled:pointer-events-auto disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0"
              >
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan Profil
              </Button>
            </div>
          </SectionCard>

          {/* ── Section 2: Tahun Ajaran & PPDB ── */}
          <SectionCard
            icon={CalendarRange}
            title="Tahun Ajaran & PPDB"
            desc="Semester aktif dan status penerimaan siswa baru"
            index={1}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Tahun Ajaran *">
                <Input
                  value={yearForm.academicYear}
                  onChange={(e) => setYearForm((f) => (f ? { ...f, academicYear: e.target.value } : f))}
                  placeholder="cth. 2025/2026"
                  className="h-10 rounded-xl"
                />
                <p className="text-xs text-muted-foreground">cth. 2025/2026</p>
              </Field>
              <Field label="Semester Aktif">
                <Select
                  value={yearForm.semester}
                  onValueChange={(v) => setYearForm((f) => (f ? { ...f, semester: v } : f))}
                >
                  <SelectTrigger className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Semester 1 (Ganjil)</SelectItem>
                    <SelectItem value="2">Semester 2 (Genap)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-border/70 bg-muted/40 px-4 py-3">
              <div>
                <Label htmlFor="ppdb-switch" className="text-sm font-medium text-slate-700">
                  PPDB Dibuka
                </Label>
                <p className="text-xs text-muted-foreground">
                  Tampilkan banner pendaftaran di modul PPDB
                </p>
              </div>
              <Switch
                id="ppdb-switch"
                checked={yearForm.ppdbOpen}
                onCheckedChange={(v) => setYearForm((f) => (f ? { ...f, ppdbOpen: v } : f))}
                className="data-[state=checked]:bg-sky-600"
              />
            </div>

            {yearForm.ppdbOpen && (
              <div className="mt-4 space-y-4">
                <Field label="Tahun Ajaran Penerimaan PPDB">
                  <Input
                    value={yearForm.ppdbYear ?? ''}
                    onChange={(e) => setYearForm((f) => (f ? { ...f, ppdbYear: e.target.value } : f))}
                    placeholder="cth. 2027/2028"
                    className="h-10 rounded-xl"
                  />
                  <p className="text-xs text-muted-foreground">Kosongkan untuk memakai tahun sesudah tahun ajaran berjalan.</p>
                </Field>
                <Field label="Teks Pengumuman PPDB">
                  <Textarea
                    value={yearForm.ppdbAnnounce}
                    onChange={(e) => setYearForm((f) => (f ? { ...f, ppdbAnnounce: e.target.value } : f))}
                    placeholder="cth. Pendaftaran peserta didik baru dibuka 1 Januari – 28 Februari…"
                    className="min-h-[80px] rounded-xl"
                  />
                </Field>
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              {yearDirty && (
                <span className="text-xs text-muted-foreground">Ada perubahan belum disimpan</span>
              )}
              <Button
                onClick={handleSaveYear}
                disabled={!yearDirty || savingYear}
                className="h-10 gap-1.5 rounded-xl bg-slate-600 text-white shadow-lg shadow-slate-600/20 transition-all hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-xl hover:shadow-slate-600/25 disabled:pointer-events-auto disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0"
              >
                {savingYear ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan
              </Button>
            </div>
          </SectionCard>
            </>
          )}

          {/* ── Lanjut ke TA berikutnya (dipindah dari Buku Induk, konfirmasi ketik) ── */}
          {!isGuru && (
            <AdvanceYearSection
              onAdvanced={async () => {
                // segarkan form agar tombol Simpan tidak mengembalikan semester lama
                const res = await settingsQ.refetch()
                if (res.data) setYearForm(toYearForm(res.data))
              }}
            />
          )}

          {/* ── Akun & hak akses (operator/admin) ── */}
          <UserAccountsSection />

          {/* ── Kop surat ── */}
          {!isGuru && <KopSuratSection school={data} />}

          {/* ── Menu bawah ponsel ── */}
          <MobileNavSection />

          {/* ── Profil Saya ── */}
          <SectionCard
            icon={UserRound}
            title="Profil Saya"
            desc="Data pengguna yang sedang masuk"
            index={2}
          >
            <div className="mb-5 flex items-center gap-4">
              <span
                className={cn(
                  'flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-sm',
                  avatarColor(user?.name ?? 'L')
                )}
              >
                {getInitials(user?.name ?? 'L')}
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-slate-900">{user?.name}</h3>
                <p className="truncate text-sm text-muted-foreground">
                  {user?.jabatan || roleLabel(user?.role ?? '')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Email (tidak dapat diubah)">
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input value={user?.email ?? ''} disabled className="h-10 rounded-xl bg-muted/50 pr-9" />
                </div>
              </Field>
              <Field label="Peran (tidak dapat diubah)">
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={user ? roleLabel(user.role) : ''}
                    disabled
                    className="h-10 rounded-xl bg-muted/50 pr-9"
                  />
                </div>
              </Field>
              <Field label="Nama Lengkap">
                <Input
                  value={userForm.name}
                  onChange={(e) => setUserForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Nama Anda"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="Jabatan">
                <Input
                  value={userForm.jabatan}
                  onChange={(e) => setUserForm((f) => ({ ...f, jabatan: e.target.value }))}
                  placeholder="cth. Guru Kelas 6A"
                  className="h-10 rounded-xl"
                />
              </Field>
              <Field label="No. HP" className="sm:col-span-2">
                <Input
                  value={userForm.phone}
                  onChange={(e) => setUserForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="08xxxxxxxxxx"
                  className="h-10 rounded-xl"
                />
              </Field>
            </div>
            <div className="mt-5 flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">Tersimpan ke akun — berlaku di semua perangkat</p>
              <Button
                onClick={handleSaveUser}
                disabled={!userDirty || savingUser}
                className="h-10 gap-1.5 rounded-xl bg-slate-600 text-white shadow-lg shadow-slate-600/20 transition-all hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-xl hover:shadow-slate-600/25 disabled:pointer-events-auto disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0"
              >
                {savingUser ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan
              </Button>
            </div>
          </SectionCard>

          {/* ── Section 4: Tentang Lahseko ── */}
          <SectionCard icon={Heart} title="Tentang Lahseko" index={3}>
            <div className="flex flex-col items-center gap-2.5 py-4 text-center">
              <Image src="/logo.svg" alt="Logo Lahseko" width={100} height={40} className="h-10 w-auto" priority />
              <h3 className="text-lg font-bold text-slate-900">Lahseko</h3>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Platform manajemen sekolah paling mudah di Indonesia.
              </p>
              <Badge variant="secondary" className="rounded-lg bg-slate-100 text-slate-600">
                v1.0 Beta
              </Badge>
              <p className="text-xs font-medium tracking-wide text-muted-foreground">
                Friendly · Human · Smart · Simple · Reliable
              </p>
              <DoodleSquiggle className="mt-2 text-slate-300" />
              <HandwrittenText className="text-base text-slate-500">
                dibuat dengan ♥ untuk sekolah Indonesia
              </HandwrittenText>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  )
}

/* ---------------- small local components ---------------- */

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-xs font-medium text-slate-600">{label}</Label>
      {children}
    </div>
  )
}

function SectionCard({
  icon: Icon,
  title,
  desc,
  index,
  children,
}: {
  icon: React.ElementType
  title: string
  desc?: string
  index: number
  children: React.ReactNode
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.06 }}
      className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm"
    >
      <div className="flex items-center gap-2.5 border-b border-border/70 bg-muted/40 px-5 py-3.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 shadow-sm">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-800">{title}</h2>
          {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </motion.section>
  )
}
