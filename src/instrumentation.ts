/** Dijalankan Next.js saat server menyala, sebelum melayani permintaan */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { migrateClassSubjects, migrateOptionalNip, migratePublicBorrower } = await import('@/lib/migrate')
  for (const migrate of [migrateClassSubjects, migrateOptionalNip, migratePublicBorrower]) {
    try {
      await migrate()
    } catch (e) {
      console.error('[migrasi]', e)
    }
  }
}
