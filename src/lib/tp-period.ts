/**
 * TP (dan nilai sumatifnya) berlaku per semester. TP lama tanpa penanda semester
 * dianggap milik semester berjalan sampai "Lanjut ke Semester/Tahun" menandainya.
 */
export const tpPeriod = (academicYear: string, semester: string) => `${academicYear}|${semester}`

export const tpInPeriod = (academicYear: string, semester: string) => ({
  OR: [{ period: tpPeriod(academicYear, semester) }, { period: null }],
})
