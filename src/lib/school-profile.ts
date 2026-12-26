/** Deskripsi beranda & kontak tambahan sekolah — diisi di Pengaturan, tampil di beranda. */

export const CONTACT_TYPES = [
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

export const MAX_CONTACTS = 10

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
