import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ppdbYearOf } from '@/lib/ppdb'

export const dynamic = 'force-dynamic'

const MAX_BODY = 20_000
const IP_LIMIT = 5 // per jam per alamat IP (best-effort, per instance server)
const GLOBAL_LIMIT = 60 // total pendaftaran masuk per jam
const PHONE_LIMIT = 3 // per nomor HP per 24 jam

const ipHits = new Map<string, number[]>()

function err(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

function clean(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : null
}

function ipRateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (ipHits.get(ip) ?? []).filter((t) => now - t < 3_600_000)
  if (recent.length >= IP_LIMIT) {
    ipHits.set(ip, recent)
    return true
  }
  recent.push(now)
  ipHits.set(ip, recent)
  if (ipHits.size > 5000) ipHits.clear()
  return false
}

/** POST /api/public/ppdb — pendaftaran murid baru oleh orang tua (tanpa login). */
export async function POST(req: Request) {
  try {
    const raw = await req.text()
    if (raw.length > MAX_BODY) return err('Data terlalu besar', 413)
    let b: Record<string, unknown>
    try {
      b = JSON.parse(raw)
    } catch {
      return err('Format data tidak valid')
    }
    if (typeof b !== 'object' || b === null) return err('Format data tidak valid')

    // jebakan untuk bot: kolom "website" tersembunyi harus kosong
    if (typeof b.website === 'string' && b.website.trim() !== '') {
      return NextResponse.json({ ok: true, regNumber: 'PPDB-0000', fullName: '' }, { status: 201 })
    }

    const school = await db.school.findUnique({ where: { id: 'school' } })
    if (!school) return err('Data sekolah belum diatur', 503)
    if (!school.ppdbOpen) return err('Pendaftaran PPDB sedang ditutup', 403)

    const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim()
    if (ipRateLimited(ip)) return err('Terlalu banyak percobaan. Coba lagi satu jam lagi.', 429)

    // --- validasi ---
    const fullName = clean(b.fullName, 100)
    if (!fullName || fullName.length < 3) return err('Nama lengkap calon murid wajib diisi')

    const gender = b.gender === 'L' || b.gender === 'P' ? b.gender : null
    if (!gender) return err('Jenis kelamin wajib dipilih')

    const birthDate = clean(b.birthDate, 10)
    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return err('Tanggal lahir wajib diisi')
    const year = Number(birthDate.slice(0, 4))
    if (year < 2005 || birthDate > new Date().toISOString().slice(0, 10)) {
      return err('Tanggal lahir tidak masuk akal, periksa kembali')
    }

    const parentName = clean(b.parentName, 100)
    if (!parentName) return err('Nama orang tua/wali wajib diisi')

    const phone = (clean(b.parentPhone, 20) ?? '').replace(/[^\d+]/g, '')
    if (!/^\+?\d{8,15}$/.test(phone)) return err('Nomor HP orang tua/wali tidak valid')

    const address = clean(b.address, 300)
    if (!address) return err('Alamat wajib diisi')

    const nisn = clean(b.nisn, 10)
    if (nisn && !/^\d{10}$/.test(nisn)) return err('NISN harus 10 angka (kosongkan bila belum punya)')

    const birthPlace = clean(b.birthPlace, 60)
    const previousSchool = clean(b.previousSchool, 100)
    const notes = clean(b.notes, 300)

    const academicYear = ppdbYearOf(school)

    // --- batas penyalahgunaan (berbasis database, berlaku di semua server) ---
    const hourAgo = new Date(Date.now() - 3_600_000)
    const dayAgo = new Date(Date.now() - 86_400_000)
    const [lastHour, samePhone, duplicate] = await Promise.all([
      db.ppdbApplicant.count({ where: { createdAt: { gte: hourAgo } } }),
      db.ppdbApplicant.count({ where: { parentPhone: phone, createdAt: { gte: dayAgo } } }),
      db.ppdbApplicant.count({ where: { fullName, birthDate, academicYear } }),
    ])
    if (lastHour >= GLOBAL_LIMIT) return err('Pendaftaran sedang ramai. Coba lagi beberapa saat lagi.', 429)
    if (samePhone >= PHONE_LIMIT) return err('Nomor HP ini sudah dipakai mendaftar beberapa kali. Hubungi sekolah.', 429)
    if (duplicate > 0) {
      return err('Data dengan nama dan tanggal lahir yang sama sudah terdaftar. Hubungi sekolah bila ada kesalahan.', 409)
    }

    // --- simpan (nomor pendaftaran dibuat server; ulangi bila bentrok) ---
    const regYear = academicYear.split('/')[0]
    const registeredAt = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10) // WIB
    let n = (await db.ppdbApplicant.count()) + 1
    for (let attempt = 0; attempt < 6; attempt++, n++) {
      const regNumber = `PPDB-${regYear}-${String(n).padStart(3, '0')}`
      try {
        await db.ppdbApplicant.create({
          data: {
            regNumber,
            academicYear,
            fullName,
            nisn,
            birthPlace,
            birthDate,
            gender,
            previousSchool,
            address,
            parentName,
            parentPhone: phone,
            notes,
            status: 'Menunggu',
            registeredAt,
          },
        })
        return NextResponse.json({ ok: true, regNumber, fullName }, { status: 201 })
      } catch (e) {
        const msg = e instanceof Error ? e.message : ''
        if (!msg.includes('Unique constraint')) throw e
      }
    }
    return err('Gagal membuat nomor pendaftaran, coba lagi', 500)
  } catch (e) {
    console.error('[public/ppdb]', e instanceof Error ? e.message : e)
    return err('Terjadi kesalahan pada server', 500)
  }
}
