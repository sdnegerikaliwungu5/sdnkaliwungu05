/** Dijalankan Next.js saat server menyala, sebelum melayani permintaan */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { migrateClassSubjects } = await import('@/lib/migrate')
  try {
    await migrateClassSubjects()
  } catch (e) {
    console.error('[migrasi]', e)
  }
}
