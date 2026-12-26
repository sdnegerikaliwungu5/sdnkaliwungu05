'use client'

import { lookupCopy } from '@/lib/library/offline-logic'
import { record, syncNow, useOffline } from '@/lib/library/offline-store'
import { today } from '@/lib/library/date'
import type { LibrarySource } from '@/components/library/source'

const data = () => {
  const { snapshot, ops } = useOffline.getState()
  if (!snapshot) throw new Error('Data belum diunduh. Sambungkan internet sebentar.')
  return { snapshot, ops }
}

export const deviceSource: LibrarySource = {
  key: 'device',
  lookup: async (code) => {
    // bila sedang online, segarkan dulu (maksimal 4 detik) supaya status pinjam mutakhir
    if (navigator.onLine) await Promise.race([syncNow(), new Promise((r) => setTimeout(r, 4000))])
    const { snapshot, ops } = data()
    return lookupCopy(snapshot, ops, code, today())
  },
  borrow: (r, who, days) =>
    record(
      'borrow',
      { bookId: r.book.id, studentId: who.studentId, borrowerName: who.borrowerName, days, copyNo: r.copyNo },
      `Pinjam ${r.book.title} oleh ${who.name}`
    ),
  giveBack: (loan, title) =>
    record('return', loan.clientId ? { loanClientId: loan.clientId } : { loanId: loan.id }, `Kembali ${title} dari ${loan.studentName}`),
  searchStudents: async (q) => {
    const needle = q.toLowerCase()
    return data()
      .snapshot.students.filter((s) => s.name.toLowerCase().includes(needle) || s.nis.toLowerCase().includes(needle))
      .map((s) => ({ id: s.id, name: s.name, nis: s.nis, classroom: { name: s.className } }))
  },
  classes: async () => data().snapshot.classes,
  addVisit: (v) => record('visit', { ...v }, `Kunjungan ${v.name}`),
}
