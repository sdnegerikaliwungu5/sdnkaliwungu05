/** Tahun pelajaran penerimaan PPDB: pilihan sekolah, atau tahun sesudah tahun berjalan. */
export function ppdbYearOf(school: { ppdbYear?: string | null; academicYear?: string | null } | null): string {
  if (school?.ppdbYear) return school.ppdbYear
  const start = Number(school?.academicYear?.split('/')[0]) || new Date().getFullYear()
  return `${start + 1}/${start + 2}`
}
