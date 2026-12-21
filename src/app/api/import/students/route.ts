import { db } from '@/lib/db'
import { ok, bad, handleDbError } from '@/lib/api-helpers'
import {
  cellStr,
  parseExcelDate,
  normalizeGender,
  normalizeStatus,
  parseClassLevel,
  parseYear,
  parseCountCell,
} from '@/lib/import-normalize'

/**
 * POST /api/import/students — import data siswa (sudah diparse dari Excel di klien).
 * Body: { rows: Record<string, unknown>[] } — key kanonik (NIS, Nama, dst).
 *
 * Aturan:
 * - NIS = patokan: sudah ada → perbarui HANYA kolom terisi; belum ada → tambah baru.
 * - Kolom kosong = tidak ada perubahan (nilai lama dipertahankan).
 * - Siswa lulus boleh tanpa kelas; jika status "lulus", tahun lulus boleh diimpor.
 * - Setiap baris dilaporkan sukses/gagal + alasan.
 */

interface RowResult {
  row: number
  nis: string
  status: 'ok' | 'error' | 'skipped'
  action?: 'created' | 'updated'
  message?: string
  changedFields?: string[]
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    const rows: unknown[] = Array.isArray(b?.rows) ? b.rows : null
    if (!rows) return bad('Data baris tidak valid')
    if (rows.length > 2000) return bad('Maksimal 2.000 baris per import')

    const classrooms = await db.classroom.findMany()
    const results: RowResult[] = []

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] as Record<string, unknown>
      const rowNo = i + 1
      const nis = cellStr(raw.nis ?? raw.NIS)

      if (!nis) {
        results.push({ row: rowNo, nis: '-', status: 'error', message: 'NIS kosong — baris dilewati' })
        continue
      }

      try {
        // --- validasi nilai dalam baris ---
        const problems: string[] = []

        const name = cellStr(raw.name ?? raw['Nama Lengkap'] ?? raw.nama)
        const genderRaw = raw.gender ?? raw['Jenis Kelamin']
        const gender = normalizeGender(genderRaw)
        if (cellStr(genderRaw) && !gender) problems.push(`Jenis kelamin "${cellStr(genderRaw)}" tidak dikenali (isi L/P)`)

        const statusRaw = raw.status ?? raw.Status
        const status = normalizeStatus(statusRaw)
        if (cellStr(statusRaw) && !status) problems.push(`Status "${cellStr(statusRaw)}" tidak dikenali (isi Aktif/Lulus/Mutasi)`)

        const birthDateRaw = raw.birthDate ?? raw['Tanggal Lahir']
        const birthDate = parseExcelDate(birthDateRaw)
        if (cellStr(birthDateRaw) && !birthDate) problems.push(`Tanggal lahir "${cellStr(birthDateRaw)}" tidak bisa dibaca`)

        const kelasRaw = raw.classroom ?? raw.Kelas
        let classId: number | null | undefined // undefined = tidak diisi
        if (cellStr(kelasRaw)) {
          const level = parseClassLevel(kelasRaw)
          const kelasName = cellStr(kelasRaw)
          const exact = classrooms.find((c) => c.name.toLowerCase() === kelasName.toLowerCase())
          if (exact) classId = exact.id
          else if (level) {
            const byLevel = classrooms.filter((c) => c.level === level)
            classId = byLevel[0]?.id ?? null
          } else {
            problems.push(`Kelas "${kelasName}" tidak dikenali`)
          }
        }

        const gradYearRaw = raw.graduateYear ?? raw['Tahun Lulus']
        const gradYear = parseYear(gradYearRaw)
        if (cellStr(gradYearRaw) && !gradYear) problems.push(`Tahun lulus "${cellStr(gradYearRaw)}" tidak valid`)

        const transferYearRaw = raw.transferYear ?? raw['Tahun Mutasi']
        const transferYear = parseYear(transferYearRaw)
        if (cellStr(transferYearRaw) && !transferYear) problems.push(`Tahun mutasi "${cellStr(transferYearRaw)}" tidak valid`)

        // kolom formulir Buku Induk — kewarganegaraan & jumlah saudara
        const natRaw = cellStr(raw.nationality ?? raw.Kewarganegaraan).toUpperCase()
        if (natRaw && !['WNI', 'WNA', 'WNA KETURUNAN'].includes(natRaw)) {
          problems.push(`Kewarganegaraan "${natRaw}" tidak dikenali (isi WNI/WNA)`)
        }
        const siblingsRaw = raw.siblings ?? raw['Jumlah Saudara']
        const siblings = parseCountCell(siblingsRaw)
        if (cellStr(siblingsRaw) && siblings === undefined) {
          problems.push(`Jumlah saudara "${cellStr(siblingsRaw)}" bukan angka bulat`)
        }

        const finalStatus = status ?? (await db.student.findUnique({ where: { nis } }))?.status ?? 'Aktif'
        if (gradYear && finalStatus !== 'Lulus') problems.push('Tahun lulus hanya bisa diisi untuk status Lulus')
        if (transferYear && finalStatus !== 'Mutasi') problems.push('Tahun mutasi hanya bisa diisi untuk status Mutasi')

        if (problems.length) {
          results.push({ row: rowNo, nis, status: 'error', message: problems.join('; ') })
          continue
        }

        const existing = await db.student.findUnique({ where: { nis } })

        if (!existing) {
          // --- siswa baru: validasi wajib ---
          if (!name) {
            results.push({ row: rowNo, nis, status: 'error', message: 'Siswa baru: nama wajib diisi' })
            continue
          }
          if (!gender) {
            results.push({ row: rowNo, nis, status: 'error', message: 'Siswa baru: jenis kelamin wajib diisi (L/P)' })
            continue
          }

          const created = await db.student.create({
            data: {
              nis,
              name,
              gender,
              nisn: cellStr(raw.nisn) || null,
              classId: classId ?? null,
              birthPlace: cellStr(raw.birthPlace) || null,
              birthDate: birthDate ?? null,
              address: cellStr(raw.address) || null,
              religion: cellStr(raw.religion) || null,
              nationality: natRaw ? (natRaw.startsWith('WNA') ? 'WNA' : 'WNI') : null,
              siblings: siblings ?? null,
              fatherName: cellStr(raw.fatherName) || null,
              fatherEducation: cellStr(raw.fatherEducation) || null,
              fatherAddress: cellStr(raw.fatherAddress) || null,
              motherName: cellStr(raw.motherName) || null,
              motherEducation: cellStr(raw.motherEducation) || null,
              motherAddress: cellStr(raw.motherAddress) || null,
              guardianName: cellStr(raw.guardianName) || null,
              guardianRelation: cellStr(raw.guardianRelation) || null,
              guardianEducation: cellStr(raw.guardianEducation) || null,
              guardianJob: cellStr(raw.guardianJob) || null,
              parentPhone: cellStr(raw.parentPhone) || null,
              status: status ?? 'Aktif',
              graduateYear: status === 'Lulus' ? gradYear : null,
              nextSchool: cellStr(raw.nextSchool) || null,
              transferYear: status === 'Mutasi' ? transferYear : null,
              transferSchool: cellStr(raw.transferSchool) || null,
            },
          })
          results.push({
            row: rowNo,
            nis,
            status: 'ok',
            action: 'created',
            message: `Siswa baru: ${created.name} ditambahkan`,
          })
        } else {
          // --- siswa lama: perbarui hanya kolom terisi ---
          const data: Record<string, unknown> = {}
          const changed: string[] = []
          const set = (field: string, value: unknown, label: string, current: unknown) => {
            const isNew = value !== null && value !== undefined && String(value) !== ''
            if (!isNew) return
            if (String(current ?? '') !== String(value)) {
              data[field] = value
              changed.push(label)
            }
          }

          set('name', name || null, 'Nama', existing.name)
          set('gender', gender ?? null, 'JK', existing.gender)
          set('nisn', cellStr(raw.nisn) || null, 'NISN', existing.nisn)
          if (classId !== undefined) set('classId', classId, 'Kelas', existing.classId)
          set('birthPlace', cellStr(raw.birthPlace) || null, 'Tempat Lahir', existing.birthPlace)
          set('birthDate', birthDate ?? null, 'Tgl Lahir', existing.birthDate)
          set('address', cellStr(raw.address) || null, 'Alamat', existing.address)
          set('religion', cellStr(raw.religion) || null, 'Agama', existing.religion)
          if (natRaw) set('nationality', natRaw.startsWith('WNA') ? 'WNA' : 'WNI', 'Kewarganegaraan', existing.nationality)
          set('siblings', siblings ?? null, 'Jml Saudara', existing.siblings)
          set('fatherName', cellStr(raw.fatherName) || null, 'Ayah', existing.fatherName)
          set('fatherEducation', cellStr(raw.fatherEducation) || null, 'Pend. Ayah', existing.fatherEducation)
          set('fatherAddress', cellStr(raw.fatherAddress) || null, 'Alamat Ayah', existing.fatherAddress)
          set('motherName', cellStr(raw.motherName) || null, 'Ibu', existing.motherName)
          set('motherEducation', cellStr(raw.motherEducation) || null, 'Pend. Ibu', existing.motherEducation)
          set('motherAddress', cellStr(raw.motherAddress) || null, 'Alamat Ibu', existing.motherAddress)
          set('guardianName', cellStr(raw.guardianName) || null, 'Wali', existing.guardianName)
          set('guardianRelation', cellStr(raw.guardianRelation) || null, 'Hub. Wali', existing.guardianRelation)
          set('guardianEducation', cellStr(raw.guardianEducation) || null, 'Pend. Wali', existing.guardianEducation)
          set('guardianJob', cellStr(raw.guardianJob) || null, 'Kerja Wali', existing.guardianJob)
          set('parentPhone', cellStr(raw.parentPhone) || null, 'Telp', existing.parentPhone)
          if (status) set('status', status, 'Status', existing.status)
          if (gradYear && (status ?? existing.status) === 'Lulus') {
            set('graduateYear', gradYear, 'Thn Lulus', existing.graduateYear)
          }
          set('nextSchool', cellStr(raw.nextSchool) || null, 'Sekolah Lanjutan', existing.nextSchool)
          if (transferYear && (status ?? existing.status) === 'Mutasi') {
            set('transferYear', transferYear, 'Thn Mutasi', existing.transferYear)
          }
          set('transferSchool', cellStr(raw.transferSchool) || null, 'Sekolah Tujuan', existing.transferSchool)

          if (!changed.length) {
            results.push({ row: rowNo, nis, status: 'skipped', message: 'Tidak ada perubahan (kolom kosong dipertahankan)' })
            continue
          }

          await db.student.update({ where: { id: existing.id }, data })
          results.push({
            row: rowNo,
            nis,
            status: 'ok',
            action: 'updated',
            message: `${existing.name}: ${changed.join(', ')} diperbarui`,
            changedFields: changed,
          })
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Kesalahan tidak diketahui'
        results.push({
          row: rowNo,
          nis,
          status: 'error',
          message: msg.includes('Unique constraint') ? 'NIS sudah dipakai baris lain di file ini' : msg,
        })
      }
    }

    return ok({
      results,
      total: rows.length,
      created: results.filter((r) => r.action === 'created').length,
      updated: results.filter((r) => r.action === 'updated').length,
      skipped: results.filter((r) => r.status === 'skipped').length,
      failed: results.filter((r) => r.status === 'error').length,
    })
  } catch (e) {
    return handleDbError(e)
  }
}
