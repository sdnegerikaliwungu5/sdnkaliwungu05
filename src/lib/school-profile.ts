/** Deskripsi beranda & kontak tambahan sekolah — diisi di Pengaturan, tampil di beranda. */

export const CONTACT_TYPES = [
  { value: 'telepon', label: 'Telepon', placeholder: 'cth. 0280-123456' },
  { value: 'email', label: 'Email', placeholder: 'sekolah@contoh.sch.id' },
  { value: 'whatsapp', label: 'WhatsApp', placeholder: '08xxxxxxxxxx' },
  { value: 'instagram', label: 'Instagram', placeholder: '@namaakun atau tautan' },
  { value: 'youtube', label: 'YouTube', placeholder: '@namakanal atau tautan' },
  { value: 'facebook', label: 'Facebook', placeholder: 'nama halaman atau tautan' },
  { value: 'tiktok', label: 'TikTok', placeholder: '@namaakun atau tautan' },
  { value: 'website', label: 'Website', placeholder: 'www.sekolah.sch.id' },
  { value: 'lainnya', label: 'Lainnya', placeholder: 'isi kontak atau tautan' },
] as const

export type ContactType = (typeof CONTACT_TYPES)[number]['value']

export interface SchoolContact {
  type: ContactType
  /** nama kontak, hanya untuk jenis "lainnya" (cth. Telegram) */
  label: string
  value: string
}

export const MAX_CONTACTS = 12

/** Terima array atau string JSON; buang baris kosong/tidak sah. */
export function parseContacts(raw: unknown): SchoolContact[] {
  let list = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  const out: SchoolContact[] = []
  for (const item of list) {
    const c = item as Partial<SchoolContact> | null
    const value = typeof c?.value === 'string' ? c.value.trim().slice(0, 200) : ''
    if (!value) continue
    const type = CONTACT_TYPES.find((t) => t.value === c?.type)?.value ?? 'lainnya'
    const label = type === 'lainnya' && typeof c?.label === 'string' ? c.label.trim().slice(0, 40) : ''
    out.push({ type, label, value })
  }
  return out.slice(0, MAX_CONTACTS)
}

export function contactName(c: SchoolContact): string {
  return c.label || (CONTACT_TYPES.find((t) => t.value === c.type)?.label ?? 'Kontak')
}

const PROFILE_BASE: Partial<Record<ContactType, string>> = {
  instagram: 'https://instagram.com/',
  youtube: 'https://youtube.com/@',
  facebook: 'https://facebook.com/',
  tiktok: 'https://tiktok.com/@',
}

/** Tautan yang aman (hanya http/https); null = tampilkan sebagai teks biasa. */
export function contactHref(c: SchoolContact): string | null {
  const v = c.value.trim()
  if (c.type === 'email') return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(v) ? `mailto:${v}` : null
  if (c.type === 'telepon') return /^\+?[\d\s().-]{5,}$/.test(v) ? `tel:${v.replace(/[^\d+]/g, '')}` : null
  if (/^https?:\/\/\S+$/i.test(v)) return v
  if (/\s/.test(v)) {
    if (c.type !== 'whatsapp') return null
  }
  // domain tanpa http, cth. instagram.com/sekolah atau www.sekolah.sch.id
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|id|org|net|me|be|ly|co|info)(\/\S*)?$/i.test(v)) return `https://${v}`
  if (c.type === 'whatsapp') {
    if (!/^\+?[\d\s().-]+$/.test(v)) return null
    const digits = v.replace(/\D/g, '').replace(/^0/, '62')
    return digits.length >= 8 ? `https://wa.me/${digits}` : null
  }
  const base = PROFILE_BASE[c.type]
  const handle = v.replace(/^@/, '')
  return base && /^[\w.-]+$/.test(handle) ? `${base}${handle}` : null
}

interface SchoolPlace {
  name?: string | null
  district?: string | null
  city?: string | null
  province?: string | null
}

/** Deskripsi otomatis bila sekolah belum mengisi deskripsinya sendiri. */
export function defaultDescription(s: SchoolPlace): string {
  const name = s.name?.trim() || 'Sekolah kami'
  const district = s.district?.trim()
  const place = [
    district && (/^(kec\.|kecamatan)/i.test(district) ? district : `Kecamatan ${district}`),
    s.city?.trim(),
    s.province?.trim(),
  ].filter(Boolean).join(', ')
  return `${name}${place ? ` berada di ${place}.` : '.'} Tempat anak-anak belajar, bermain, dan tumbuh bersama dalam suasana yang hangat.`
}

/** Telepon & email utama (dipakai kop surat) digabung jadi satu daftar di Pengaturan. */
export function mergeContacts(phone: string | null, email: string | null, extra: SchoolContact[]): SchoolContact[] {
  return [
    ...(phone ? [{ type: 'telepon' as const, label: '', value: phone }] : []),
    ...(email ? [{ type: 'email' as const, label: '', value: email }] : []),
    ...extra,
  ]
}

/** Kebalikan mergeContacts: telepon & email pertama jadi data utama, sisanya kontak tambahan. */
export function splitContacts(list: SchoolContact[]) {
  const rest = list.filter((c) => c.value.trim())
  const take = (type: ContactType) => {
    const i = rest.findIndex((c) => c.type === type)
    return i < 0 ? '' : rest.splice(i, 1)[0].value.trim()
  }
  return { phone: take('telepon'), email: take('email'), contacts: rest }
}

/** Teks misi per baris → daftar poin, nomor/tanda di depan dibuang. */
export function missionPoints(text: string | null | undefined): string[] {
  return (text ?? '')
    .split('\n')
    .map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim())
    .filter(Boolean)
}
