import { describe, expect, test } from 'bun:test'
import { contactHref, defaultDescription, parseContacts, type ContactType } from './school-profile'

const href = (type: ContactType, value: string) => contactHref({ type, label: '', value })

describe('kontak sekolah', () => {
  test('membuat tautan dari nama akun atau nomor', () => {
    expect(href('instagram', '@sdn.contoh')).toBe('https://instagram.com/sdn.contoh')
    expect(href('youtube', 'sdncontoh')).toBe('https://youtube.com/@sdncontoh')
    expect(href('whatsapp', '0812-3456 7890')).toBe('https://wa.me/6281234567890')
    expect(href('website', 'www.contoh.sch.id')).toBe('https://www.contoh.sch.id')
    expect(href('instagram', 'instagram.com/sdn')).toBe('https://instagram.com/sdn')
  })

  test('tidak membuat tautan berbahaya atau asal', () => {
    expect(href('lainnya', 'javascript:alert(1)')).toBeNull()
    expect(href('website', 'data:text/html,x')).toBeNull()
    expect(href('youtube', 'SD Negeri Contoh')).toBeNull()
  })

  test('membuang baris kosong dan data rusak', () => {
    expect(parseContacts('bukan json')).toEqual([])
    expect(parseContacts([{ type: 'x', value: ' halo ' }, { type: 'instagram', value: '' }, null])).toEqual([
      { type: 'lainnya', label: '', value: 'halo' },
    ])
  })

  test('deskripsi otomatis mengikuti data sekolah', () => {
    expect(defaultDescription({ name: 'SDN Contoh', district: 'Kecamatan A', city: 'Kab. B' })).toStartWith(
      'SDN Contoh berada di Kecamatan A, Kab. B.'
    )
  })
})
