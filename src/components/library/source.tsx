'use client'

/** Dialog pinjam/kembali/kunjungan memakai server (petugas) atau penyimpanan perangkat (mode pengunjung) */
import { createContext, useContext } from 'react'
import { apiGet, apiPatch, apiPost, qs } from '@/lib/api'
import type { Borrower } from '@/components/library/borrower-picker'

export interface LoanInfo {
  id: number
  clientId?: string
  studentName: string
  className: string
  borrowDate: string
  dueDate: string
  overdue: boolean
}

export interface ScanResult {
  book: { id: number; code: string; title: string; author: string }
  copyNo: number
  available: number
  loan: LoanInfo | null
  manualLoans: LoanInfo[]
}

export interface StudentOption {
  id: number
  name: string
  nis: string
  classroom?: { name: string } | null
}

export interface ClassOption {
  id: number
  name: string
  studentCount: number
}

export interface VisitInput {
  kind: string
  name: string
  detail: string
  count: number
  purpose: string
}

export interface LibrarySource {
  key: 'server' | 'device'
  lookup: (code: string) => Promise<ScanResult>
  /** false = tersimpan di perangkat, menunggu internet */
  borrow: (r: ScanResult, who: Borrower, days: number) => Promise<boolean>
  giveBack: (loan: LoanInfo, title: string) => Promise<boolean>
  searchStudents: (q: string) => Promise<StudentOption[]>
  classes: () => Promise<ClassOption[]>
  addVisit: (v: VisitInput) => Promise<boolean>
}

const server: LibrarySource = {
  key: 'server',
  lookup: (code) => apiGet<ScanResult>(`/library/scan${qs({ code })}`),
  borrow: async (r, who, days) => {
    await apiPost('/library/loans', { bookId: r.book.id, studentId: who.studentId, borrowerName: who.borrowerName, days, copyNo: r.copyNo })
    return true
  },
  giveBack: async (loan) => {
    await apiPatch(`/library/loans/${loan.id}`, {})
    return true
  },
  searchStudents: async (q) => (await apiGet<{ data: StudentOption[] }>(`/students${qs({ all: 1, status: 'Aktif', q })}`)).data,
  classes: () => apiGet<ClassOption[]>('/classes'),
  addVisit: async (v) => {
    await apiPost('/library/visits', v)
    return true
  },
}

const SourceContext = createContext<LibrarySource>(server)

export const SourceProvider = SourceContext.Provider
export const useLibrarySource = () => useContext(SourceContext)

export const PENDING_NOTE = ' (tersimpan di perangkat, dikirim saat ada internet)'
