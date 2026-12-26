'use client'

import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  UsersRound,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ShieldCheck,
  KeyRound,
  Lock,
  LayoutGrid,
  GraduationCap,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api'
import { useAuthUI } from '@/lib/auth-store'
import { MODULES, MODULE_GROUPS, type ModuleKey } from '@/lib/modules'
import { getInitials, avatarColor } from '@/lib/format'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface UserRow {
  id: string
  email: string
  name: string
  role: string
  jabatan: string | null
  phone: string | null
  allowedModules: string[] | null
  allowedClasses: number[] | null
  createdAt: string
}

interface ClassRow {
  id: number
  name: string
  level: number
  studentCount: number
}

const ROLE_OPTIONS = [
  { value: 'guru', label: 'Guru' },
  { value: 'operator', label: 'Operator Sekolah' },
  { value: 'admin', label: 'Admin Sekolah' },
  { value: 'kepsek', label: 'Kepala Sekolah' },
]

function roleBadgeClass(role: string): string {
  if (role === 'admin' || role === 'operator') return 'bg-violet-100 text-violet-700 ring-1 ring-violet-200'
  if (role === 'kepsek') return 'bg-amber-100 text-amber-700 ring-1 ring-amber-200'
  return 'bg-sky-100 text-sky-700 ring-1 ring-sky-200'
}

function roleLabel(role: string): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role
}

interface FormState {
  name: string
  email: string
  role: string
  jabatan: string
  phone: string
  password: string
  allModules: boolean
  modules: ModuleKey[]
  allClasses: boolean
  classes: number[]
}

const EMPTY_FORM: FormState = {
  name: '',
  email: '',
  role: 'guru',
  jabatan: '',
  phone: '',
  password: '',
  allModules: false,
  modules: ['dashboard', 'students', 'attendance', 'grades', 'report-cards'],
  allClasses: false,
  classes: [],
}

/**
 * Section Pengaturan — Akun & Hak Akses.
 * Operator/admin membuat akun untuk guru dan mengatur modul yang bisa dibuka,
 * supaya guru fokus pada yang dibutuhkan.
 */
export function UserAccountsSection() {
  const queryClient = useQueryClient()
  const { user: me, updateUser } = useAuthUI()

  // hitung sebelum hook query — non-admin/operator tidak perlu memuat apa pun
  // (section ini render null; tanpa ini useQuery tetap menembak /api/users → 403)
  const isAdmin = me?.role === 'admin' || me?.role === 'operator'

  const usersQ = useQuery({
    queryKey: ['users'],
    queryFn: () => apiGet<{ data: UserRow[]; total: number }>('/users'),
    enabled: isAdmin,
  })
  const classesQ = useQuery({
    queryKey: ['classes'],
    queryFn: () => apiGet<ClassRow[]>('/classes'),
    enabled: isAdmin,
  })

  const [dialog, setDialog] = useState<{ mode: 'create' | 'edit'; user?: UserRow } | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [deleteUser, setDeleteUser] = useState<UserRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!dialog) return
    if (dialog.mode === 'create') {
      setForm(EMPTY_FORM)
    } else if (dialog.user) {
      const u = dialog.user
      setForm({
        name: u.name,
        email: u.email,
        role: u.role,
        jabatan: u.jabatan ?? '',
        phone: u.phone ?? '',
        password: '',
        allModules: u.allowedModules === null,
        modules: (u.allowedModules ?? []) as ModuleKey[],
        allClasses: u.allowedClasses === null,
        classes: u.allowedClasses ?? [],
      })
    }
  }, [dialog])

  if (!isAdmin) return null

  const users = usersQ.data?.data ?? []
  const classes = classesQ.data ?? []
  const selectedCount = form.modules.length
  const isGuruRole = form.role === 'guru'
  const classNamesById = new Map(classes.map((c) => [c.id, c.name]))

  async function handleSave() {
    if (!dialog) return
    if (!form.name.trim()) {
      toast.error('Nama wajib diisi')
      return
    }
    if (dialog.mode === 'create') {
      if (!form.email.trim()) return toast.error('Email wajib diisi')
      if (form.password.length < 6) return toast.error('Password minimal 6 karakter')
    }
    if (!form.allModules && selectedCount === 0) {
      return toast.error('Pilih minimal satu modul, atau beri akses semua modul')
    }
    if (isGuruRole && !form.allClasses && form.classes.length === 0) {
      return toast.error('Pilih minimal satu kelas yang diampu, atau beri akses semua kelas')
    }

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      jabatan: form.jabatan.trim(),
      phone: form.phone.trim(),
      allowedModules: form.allModules ? null : form.modules,
      // pembatasan kelas hanya relevan untuk guru; peran lain → semua kelas
      allowedClasses: form.role === 'guru' && !form.allClasses ? form.classes : null,
    }
    if (dialog.mode === 'create') {
      payload.email = form.email.trim().toLowerCase()
      payload.role = form.role
      payload.password = form.password
    } else {
      if (dialog.user && dialog.user.id !== me?.id) payload.role = form.role
      if (form.password) payload.password = form.password
    }

    setSaving(true)
    try {
      if (dialog.mode === 'create') {
        await apiPost('/users', payload)
        toast.success('Akun dibuat', {
          description: `${form.name.trim()} dapat masuk dengan email & password yang diatur.`,
        })
      } else if (dialog.user) {
        const updated = await apiPatch<UserRow>(`/users/${dialog.user.id}`, payload)
        toast.success('Akun diperbarui', { description: form.name.trim() })
        // sinkronkan sesi sendiri bila yang diedit akun kita
        if (dialog.user.id === me?.id) {
          updateUser({
            name: updated.name,
            jabatan: updated.jabatan,
            phone: updated.phone,
            role: updated.role,
            allowedModules: updated.allowedModules,
            allowedClasses: updated.allowedClasses,
          })
        }
      }
      setDialog(null)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menyimpan akun')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteUser) return
    setDeleting(true)
    try {
      await apiDelete(`/users/${deleteUser.id}`)
      toast.success('Akun dihapus', { description: `${deleteUser.name} tidak bisa masuk lagi.` })
      setDeleteUser(null)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus akun')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border/70 bg-muted/40 px-5 py-3.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700 shadow-sm">
          <UsersRound className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-800">Akun & Hak Akses</h2>
          <p className="text-xs text-muted-foreground">
            Buat akun untuk guru dan atur modul yang bisa mereka buka — biar fokus mengajar.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setDialog({ mode: 'create' })}
          className="h-9 shrink-0 gap-1.5 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700"
        >
          <Plus className="h-4 w-4" /> Tambah Akun
        </Button>
      </div>

      <div className="p-5">
        {usersQ.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-muted/60" />
            ))}
          </div>
        ) : usersQ.isError ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3 text-sm text-rose-700">
            Gagal memuat daftar akun. Coba muat ulang halaman.
          </p>
        ) : (
          <ul className="space-y-2">
            {users.map((u) => {
              const isSelf = u.id === me?.id
              const modulesLabel =
                u.allowedModules === null
                  ? 'Semua modul'
                  : `${u.allowedModules.length} modul terpilih`
              const classesLabel =
                u.role !== 'guru'
                  ? null
                  : u.allowedClasses === null
                    ? 'Semua kelas'
                    : u.allowedClasses.length
                      ? u.allowedClasses.map((id) => classNamesById.get(id) ?? `#${id}`).join(', ')
                      : 'Belum ada kelas'
              return (
                <li
                  key={u.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-background/60 px-3.5 py-3"
                >
                  <span
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
                      avatarColor(u.name)
                    )}
                  >
                    {getInitials(u.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-800">
                      <span className="truncate">{u.name}</span>
                      {isSelf && (
                        <Badge className="rounded-md bg-brand-50 px-1.5 py-0 text-[10px] font-semibold text-brand-700">
                          Anda
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email} · {u.jabatan || roleLabel(u.role)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold', roleBadgeClass(u.role))}>
                      {roleLabel(u.role)}
                    </span>
                    <span className="hidden items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground sm:inline-flex">
                      <LayoutGrid className="h-3 w-3" /> {modulesLabel}
                    </span>
                    {classesLabel && (
                      <span
                        className="hidden max-w-[220px] items-center gap-1 truncate rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200 sm:inline-flex"
                        title={`Kelas yang diampu: ${classesLabel}`}
                      >
                        <GraduationCap className="h-3 w-3 shrink-0" /> {classesLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setDialog({ mode: 'edit', user: u })}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-muted hover:text-slate-700"
                      title="Edit akun & hak akses"
                      aria-label={`Edit akun ${u.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <p className="mt-4 flex items-start gap-1.5 rounded-xl bg-violet-50/60 px-3 py-2.5 text-xs leading-relaxed text-violet-800">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Guru dengan akses terbatas hanya melihat modul yang dipilih di menu, dashboard, dan pencarian —
          modul lain otomatis disembunyikan. Kelas yang tidak diampu juga disembunyikan dari seluruh
          menu (absensi, nilai, rapor, dsb.).
        </p>
      </div>

      {/* Dialog tambah / edit akun */}
      <Dialog open={!!dialog} onOpenChange={(v) => !v && setDialog(null)}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">
              {dialog?.mode === 'create' ? 'Buat Akun Baru' : `Edit Akun — ${dialog?.user?.name ?? ''}`}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Atur identitas, peran, dan modul yang bisa dibuka akun ini.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="Nama Lengkap *" className="sm:col-span-2">
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="cth. Ratna Juwita"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="Email (untuk masuk)">
              {dialog?.mode === 'create' ? (
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="guru@sdn3bandung.sch.id"
                  className="h-10 rounded-xl"
                />
              ) : (
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input value={form.email} disabled className="h-10 rounded-xl bg-muted/50 pr-9" />
                </div>
              )}
            </Field>
            <Field label="Peran">
              {dialog?.mode === 'edit' && dialog.user?.id === me?.id ? (
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input value={roleLabel(form.role)} disabled className="h-10 rounded-xl bg-muted/50 pr-9" />
                </div>
              ) : (
                <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}>
                  <SelectTrigger className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field label="Jabatan">
              <Input
                value={form.jabatan}
                onChange={(e) => setForm((f) => ({ ...f, jabatan: e.target.value }))}
                placeholder="cth. Guru Kelas 2A"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field label="No. HP">
              <Input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="08xxxxxxxxxx"
                className="h-10 rounded-xl"
              />
            </Field>
            <Field
              label={dialog?.mode === 'create' ? 'Password *' : 'Password Baru'}
              className="sm:col-span-2"
            >
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder={dialog?.mode === 'create' ? 'minimal 6 karakter' : 'kosongkan jika tidak diubah'}
                  className="h-10 rounded-xl pl-9"
                  autoComplete="new-password"
                />
              </div>
            </Field>
          </div>

          {/* Hak akses modul */}
          <div className="mt-1 rounded-xl border border-border/70 bg-muted/30 p-3.5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Akses Semua Modul</Label>
                <p className="text-[11px] text-muted-foreground">
                  {form.allModules ? 'Akun dapat membuka seluruh modul' : `Pilih modul (${selectedCount} dipilih)`}
                </p>
              </div>
              <Switch
                checked={form.allModules}
                onCheckedChange={(v) => setForm((f) => ({ ...f, allModules: v }))}
                className="data-[state=checked]:bg-violet-600"
                aria-label="Akses semua modul"
              />
            </div>

            {!form.allModules && (
              <div className="space-y-3">
                {MODULE_GROUPS.map((group) => {
                  const items = MODULES.filter((m) => m.group === group.key)
                  if (!items.length) return null
                  return (
                    <div key={group.key}>
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {group.label}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {items.map((m) => {
                          const checked = form.modules.includes(m.key)
                          return (
                            <label
                              key={m.key}
                              className={cn(
                                'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors',
                                checked
                                  ? 'border-violet-300 bg-violet-50 text-violet-800'
                                  : 'border-border bg-background text-slate-600 hover:bg-muted/60'
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(v) =>
                                  setForm((f) => ({
                                    ...f,
                                    modules: v
                                      ? [...f.modules, m.key]
                                      : f.modules.filter((k) => k !== m.key),
                                  }))
                                }
                                className="data-[state=checked]:border-violet-600 data-[state=checked]:bg-violet-600"
                              />
                              <span className="truncate font-medium">{m.name}</span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Kelas yang diampu — hanya untuk guru */}
          {isGuruRole && (
            <div className="mt-1 rounded-xl border border-border/70 bg-muted/30 p-3.5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <Label className="text-xs font-semibold text-slate-700">Kelas yang Diampu</Label>
                  <p className="text-[11px] text-muted-foreground">
                    {form.allClasses
                      ? 'Guru dapat membuka semua kelas'
                      : form.classes.length
                        ? `${form.classes.length} kelas dipilih — kelas lain otomatis disembunyikan`
                        : 'Pilih kelas agar guru fokus mengajar di kelasnya'}
                  </p>
                </div>
                <Switch
                  checked={form.allClasses}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, allClasses: v }))}
                  className="data-[state=checked]:bg-emerald-600"
                  aria-label="Akses semua kelas"
                />
              </div>

              {!form.allClasses && (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {classes.length === 0 ? (
                    <p className="col-span-full text-[11px] text-muted-foreground">
                      Belum ada kelas di sekolah.
                    </p>
                  ) : (
                    classes.map((c) => {
                      const checked = form.classes.includes(c.id)
                      return (
                        <label
                          key={c.id}
                          className={cn(
                            'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors',
                            checked
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-border bg-background text-slate-600 hover:bg-muted/60'
                          )}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) =>
                              setForm((f) => ({
                                ...f,
                                classes: v
                                  ? [...f.classes, c.id]
                                  : f.classes.filter((id) => id !== c.id),
                              }))
                            }
                            className="data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600"
                          />
                          <span className="truncate font-medium">{c.name}</span>
                          <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                            {c.studentCount}
                          </span>
                        </label>
                      )
                    })
                  )}
                </div>
              )}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            {/* hapus sengaja disembunyikan di sini agar tidak kepencet dari daftar */}
            {dialog?.mode === 'edit' && dialog.user && dialog.user.id !== me?.id && (
              <button
                type="button"
                onClick={() => {
                  setDeleteUser(dialog.user!)
                  setDialog(null)
                }}
                disabled={saving}
                className="mr-auto flex items-center gap-1.5 text-xs text-slate-400 underline-offset-2 hover:text-rose-600 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" /> Hapus akun ini
              </button>
            )}
            <Button variant="outline" onClick={() => setDialog(null)} disabled={saving} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="h-10 gap-1.5 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {dialog?.mode === 'create' ? 'Buat Akun' : 'Simpan Perubahan'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteUser}
        onOpenChange={(v) => !v && setDeleteUser(null)}
        title={`Hapus akun ${deleteUser?.name ?? ''}?`}
        desc={`${deleteUser?.email ?? ''} tidak akan bisa masuk lagi. Riwayat data sekolah tidak terpengaruh.`}
        loading={deleting}
        typeToConfirm="HAPUS"
        onConfirm={handleDelete}
      />
    </motion.section>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-xs font-medium text-slate-600">{label}</Label>
      {children}
    </div>
  )
}
