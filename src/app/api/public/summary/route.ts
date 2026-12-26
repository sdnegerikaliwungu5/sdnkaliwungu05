import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ppdbYearOf } from '@/lib/ppdb'
import { defaultDescription, missionPoints, parseContacts } from '@/lib/school-profile'

export const dynamic = 'force-dynamic'

/**
 * GET /api/public/summary — ringkasan data sekolah untuk beranda publik.
 * HANYA berisi angka agregat, profil sekolah, dan pengumuman.
 * Tidak ada data pribadi siswa/guru.
 */
export async function GET() {
  try {
    const [school, students, male, teachers, classes, announcements] = await Promise.all([
      db.school.findUnique({ where: { id: 'school' } }),
      db.student.count({ where: { status: 'Aktif' } }),
      db.student.count({ where: { status: 'Aktif', gender: 'L' } }),
      db.teacher.count(),
      db.classroom.count(),
      db.announcement.findMany({
        orderBy: [{ pinned: 'desc' }, { date: 'desc' }],
        take: 6,
        select: { id: true, title: true, content: true, priority: true, pinned: true, date: true },
      }),
    ])

    const body = {
      school: {
        name: school?.name ?? 'Sekolah Dasar',
        description: school?.description || defaultDescription(school ?? {}),
        contacts: parseContacts(school?.contacts),
        vision: school?.vision ?? null,
        mission: missionPoints(school?.mission),
        address: school?.address ?? null,
        district: school?.district ?? null,
        city: school?.city ?? null,
        province: school?.province ?? null,
        phone: school?.phone ?? null,
        email: school?.email ?? null,
        principal: school?.principal ?? null,
        academicYear: school?.academicYear ?? null,
        ppdbOpen: school?.ppdbOpen ?? false,
        ppdbYear: ppdbYearOf(school),
        ppdbAnnounce: school?.ppdbAnnounce ?? null,
      },
      stats: { students, male, female: students - male, teachers, classes },
      announcements: announcements.map((a: { id: number; title: string; content: string; priority: string; pinned: boolean; date: Date }) => ({
        id: a.id,
        title: a.title,
        content: a.content.length > 600 ? `${a.content.slice(0, 600)}…` : a.content,
        priority: a.priority,
        pinned: a.pinned,
        date: a.date.toISOString(),
      })),
    }
    return NextResponse.json(body, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    })
  } catch (e) {
    console.error('[public/summary]', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Data belum dapat dimuat' }, { status: 500 })
  }
}
