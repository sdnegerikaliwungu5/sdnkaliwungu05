import { DEFAULT_CATEGORY, normalizeCategory } from '@/lib/library/categories'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { sequenceOf, letterSettings } from '@/lib/letter-sequence'
import { ppdbYearOf } from '@/lib/ppdb'
import { ENTITIES, type EntityKey, type ImportResult, type Row } from '@/lib/transfer/spec'

export interface Ctx {
  /** id rombel yang boleh diakses; null = semua */
  classIds: number[] | null
  params: URLSearchParams
}

type Op = () => Prisma.PrismaPromise<unknown>
interface Plan extends ImportResult {
  ops: Op[]
}

const opt = (v?: string) => v?.trim() || null
const int = (v?: string) => {
  const n = Number(String(v ?? '').replace(/[^\d-]/g, ''))
  return v?.trim() && Number.isInteger(n) ? n : null
}
const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)
const pick = <T extends string>(v: string | undefined, options: T[], fallback?: T) =>
  options.find((o) => o.toLowerCase() === v?.trim().toLowerCase()) ?? (v?.trim() ? null : fallback ?? null)

/** jalankan per baris; baris bermasalah dicatat, tidak menggagalkan yang lain */
function planner() {
  const plan: Plan = { added: 0, updated: 0, skipped: 0, errors: [], ops: [] }
  return {
    plan,
    add: (op: Op) => (plan.added++, plan.ops.push(op)),
    update: (op: Op) => (plan.updated++, plan.ops.push(op)),
    skip: () => plan.skipped++,
    fail: (line: number, message: string) => plan.errors.push(`Baris ${line}: ${message}`),
  }
}

/** baris di Excel = indeks + 2 (baris 1 judul kolom) */
function eachRow(entity: EntityKey, rows: Row[], p: ReturnType<typeof planner>, fn: (r: Row, line: number) => void) {
  const required = ENTITIES[entity].columns.filter((c) => 'required' in c && c.required)
  rows.forEach((r, i) => {
    const missing = required.filter((c) => !r[c.key]?.trim())
    if (missing.length) p.fail(i + 2, `${missing.map((c) => c.header).join(', ')} wajib diisi`)
    else fn(r, i + 2)
  })
}

/** berkas berisi m baris kembar dan database sudah punya k → tambah m − k saja */
function counter(keys: string[]) {
  const left = new Map<string, number>()
  for (const k of keys) left.set(k, (left.get(k) ?? 0) + 1)
  return (k: string) => {
    const n = left.get(k) ?? 0
    if (n) left.set(k, n - 1)
    return n > 0
  }
}

const studentScope = (ctx: Ctx) => (ctx.classIds ? { classId: { in: ctx.classIds } } : {})
async function studentsByNis(ctx: Ctx) {
  const list = await db.student.findMany({ where: studentScope(ctx), select: { id: true, nis: true, name: true } })
  return new Map(list.map((s) => [s.nis, s]))
}

interface Entity {
  rows: (ctx: Ctx) => Promise<Record<string, unknown>[]>
  plan: (rows: Row[], ctx: Ctx) => Promise<Plan>
}

export const HANDLERS: Record<EntityKey, Entity> = {
  teachers: {
    rows: () => db.teacher.findMany({ orderBy: { name: 'asc' } }),
    async plan(rows) {
      const p = planner()
      const list = await db.teacher.findMany({ select: { id: true, nip: true, name: true } })
      const byNip = new Map(list.flatMap((t) => (t.nip ? [[t.nip, t.id] as const] : [])))
      const seen = new Set<string>()
      eachRow('teachers', rows, p, (r, line) => {
        const nip = r.nip?.trim() ?? ''
        const gender = pick(r.gender, ['L', 'P'])
        if (/e\+/i.test(nip)) return p.fail(line, 'NIP terbaca sebagai angka ilmiah, ketik sebagai teks')
        if (!gender) return p.fail(line, 'L/P harus L atau P')
        const name = r.name.trim()
        const key = nip || `nama:${name.toLowerCase()}`
        if (seen.has(key)) return p.fail(line, `${nip ? `NIP ${nip}` : `Nama ${name}`} muncul dua kali`)
        seen.add(key)
        // cocokkan lewat NIP; tanpa NIP lewat nama (baris ber-NIP hanya melengkapi guru yang NIP-nya kosong)
        const sameName = list.filter((t) => t.name.trim().toLowerCase() === name.toLowerCase() && (!nip || !t.nip))
        if (!byNip.has(nip) && sameName.length > 1) return p.fail(line, `Ada lebih dari satu guru bernama ${name}, isi NIP`)
        const id = byNip.get(nip) ?? sameName[0]?.id
        const data = {
          name: r.name.trim(),
          gender,
          ...(opt(r.position) && { position: r.position.trim() }),
          ...(opt(r.subject) && { subject: r.subject.trim() }),
          ...(opt(r.status) && { status: r.status.trim() }),
          ...(opt(r.birthPlace) && { birthPlace: r.birthPlace.trim() }),
          ...(isDate(r.birthDate) && { birthDate: r.birthDate }),
          ...(opt(r.address) && { address: r.address.trim() }),
          ...(opt(r.phone) && { phone: r.phone.trim() }),
          ...(opt(r.email) && { email: r.email.trim() }),
          ...(int(r.joinYear) && { joinYear: int(r.joinYear) }),
        }
        if (id) p.update(() => db.teacher.update({ where: { id }, data: { ...data, ...(nip && { nip }) } }))
        else p.add(() => db.teacher.create({ data: { nip: nip || null, position: 'Guru', subject: '', ...data } }))
      })
      return p.plan
    },
  },

  finance: {
    async rows() {
      const list = await db.financeTransaction.findMany({ orderBy: [{ date: 'asc' }, { id: 'asc' }] })
      return list.map((t) => ({ ...t, type: t.type === 'income' ? 'Pemasukan' : 'Pengeluaran' }))
    },
    async plan(rows) {
      const p = planner()
      const key = (t: { date: string; type: string; category: string; description: string; amount: number }) =>
        JSON.stringify([t.date, t.type, t.category, t.description, t.amount])
      const has = counter((await db.financeTransaction.findMany()).map(key))
      eachRow('finance', rows, p, (r, line) => {
        const jenis = pick(r.type, ['Pemasukan', 'Pengeluaran'])
        const amount = int(r.amount)
        if (!jenis) return p.fail(line, 'Jenis harus Pemasukan atau Pengeluaran')
        if (!amount || amount <= 0) return p.fail(line, 'Jumlah harus lebih dari 0')
        if (!isDate(r.date)) return p.fail(line, 'Tanggal tidak terbaca')
        const data = {
          date: r.date,
          type: jenis === 'Pemasukan' ? 'income' : 'expense',
          category: opt(r.category) ?? 'Lainnya',
          description: r.description.trim(),
          amount,
        }
        if (has(key(data))) p.skip()
        else p.add(() => db.financeTransaction.create({ data }))
      })
      return p.plan
    },
  },

  savings: {
    async rows(ctx) {
      const list = await db.savingsTransaction.findMany({
        where: { student: studentScope(ctx) },
        include: { student: true },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      })
      return list.map((t) => ({ ...t, nis: t.student.nis, name: t.student.name, type: t.type === 'setor' ? 'Setor' : 'Tarik' }))
    },
    async plan(rows, ctx) {
      const p = planner()
      const students = await studentsByNis(ctx)
      const all = await db.savingsTransaction.findMany({ where: { student: studentScope(ctx) } })
      const key = (t: { studentId: number; date: string; type: string; amount: number; note: string | null }) =>
        JSON.stringify([t.studentId, t.date, t.type, t.amount, t.note ?? ''])
      const has = counter(all.map(key))
      const balance = new Map<number, number>()
      for (const t of all) balance.set(t.studentId, (balance.get(t.studentId) ?? 0) + (t.type === 'setor' ? t.amount : -t.amount))
      const valid: { line: number; data: { studentId: number; date: string; type: string; amount: number; note: string | null } }[] = []
      eachRow('savings', rows, p, (r, line) => {
        const student = students.get(r.nis.trim())
        const type = pick(r.type, ['Setor', 'Tarik'])?.toLowerCase()
        const amount = int(r.amount)
        if (!student) return p.fail(line, `NIS ${r.nis} tidak ditemukan`)
        if (!type) return p.fail(line, 'Jenis harus Setor atau Tarik')
        if (!amount || amount <= 0) return p.fail(line, 'Jumlah harus lebih dari 0')
        if (!isDate(r.date)) return p.fail(line, 'Tanggal tidak terbaca')
        valid.push({ line, data: { studentId: student.id, date: r.date, type, amount, note: opt(r.note) } })
      })
      // urut tanggal (setoran dulu) agar cek saldo benar
      valid.sort((a, b) => a.data.date.localeCompare(b.data.date) || a.data.type.localeCompare(b.data.type))
      for (const { line, data } of valid) {
        if (has(key(data))) {
          p.skip()
          continue
        }
        const next = (balance.get(data.studentId) ?? 0) + (data.type === 'setor' ? data.amount : -data.amount)
        if (next < 0) p.fail(line, 'Saldo tidak cukup untuk penarikan ini')
        else {
          balance.set(data.studentId, next)
          p.add(() => db.savingsTransaction.create({ data }))
        }
      }
      return p.plan
    },
  },

  books: {
    rows: () => db.book.findMany({ orderBy: { code: 'asc' } }),
    async plan(rows) {
      const p = planner()
      const existing = new Set((await db.book.findMany({ select: { code: true } })).map((b) => b.code))
      const seen = new Set<string>()
      eachRow('books', rows, p, (r, line) => {
        const code = r.code.trim()
        if (seen.has(code)) return p.fail(line, `Kode ${code} muncul dua kali`)
        seen.add(code)
        const data = {
          title: r.title.trim(),
          author: r.author.trim(),
          ...(r.category?.trim() && { category: normalizeCategory(r.category) }),
          isbn: opt(r.isbn),
          copies: Math.max(1, int(r.copies) ?? 1),
          // berkas lama tanpa kolom ini tidak menghapus deskripsi yang sudah ada
          ...(r.description?.trim() && { description: r.description.trim().slice(0, 1000) }),
        }
        if (existing.has(code)) p.update(() => db.book.update({ where: { code }, data }))
        else p.add(() => db.book.create({ data: { code, category: DEFAULT_CATEGORY, ...data } }))
      })
      return p.plan
    },
  },

  loans: {
    async rows(ctx) {
      const list = await db.bookLoan.findMany({
        where: ctx.classIds ? { student: studentScope(ctx) } : {},
        include: { book: true, student: true },
        orderBy: { borrowDate: 'asc' },
      })
      return list.map((l) => ({ ...l, code: l.book.code, nis: l.student?.nis ?? '', name: l.student?.name ?? l.borrowerName ?? '' }))
    },
    async plan(rows, ctx) {
      const p = planner()
      const students = await studentsByNis(ctx)
      const books = await db.book.findMany({ include: { loans: true } })
      const byCode = new Map(books.map((b) => [b.code, b]))
      const out = new Map(books.map((b) => [b.id, b.loans.filter((l) => l.status === 'dipinjam').length]))
      const seen = new Set<string>()
      eachRow('loans', rows, p, (r, line) => {
        const book = byCode.get(r.code.trim())
        const nis = r.nis?.trim() ?? ''
        const student = nis ? students.get(nis) : undefined
        const borrowerName = nis ? null : (r.name?.trim() || null) // tanpa NIS = peminjam umum
        if (!book) return p.fail(line, `Kode buku ${r.code} tidak ada`)
        if (nis && !student) return p.fail(line, `NIS ${nis} tidak ditemukan`)
        if (!nis && !borrowerName) return p.fail(line, 'Isi NIS, atau Nama untuk peminjam umum')
        if (!isDate(r.borrowDate) || !isDate(r.dueDate)) return p.fail(line, 'Tanggal tidak terbaca')
        const k = `${book.id}|${student?.id ?? borrowerName}|${r.borrowDate}`
        if (seen.has(k)) return p.fail(line, 'Peminjaman muncul dua kali')
        seen.add(k)
        const returnDate = isDate(r.returnDate) ? r.returnDate : null
        const data = { dueDate: r.dueDate, returnDate, status: returnDate ? 'kembali' : 'dipinjam' }
        const old = book.loans.find((l) => (student ? l.studentId === student.id : l.studentId === null && l.borrowerName === borrowerName) && l.borrowDate === r.borrowDate)
        const delta = (data.status === 'dipinjam' ? 1 : 0) - (old?.status === 'dipinjam' ? 1 : 0)
        if (delta > 0 && out.get(book.id)! + delta > book.copies) return p.fail(line, `Stok ${book.title} tidak cukup`)
        out.set(book.id, out.get(book.id)! + delta)
        // pinjaman yang dibuka lagi lewat impor dilepas dari nomor eksemplarnya (bisa jadi sudah dipakai)
        const reopened = old?.status !== 'dipinjam' && data.status === 'dipinjam'
        if (old) p.update(() => db.bookLoan.update({ where: { id: old.id }, data: { ...data, ...(reopened && { copyNo: null }) } }))
        else p.add(() => db.bookLoan.create({ data: { bookId: book.id, studentId: student?.id ?? null, borrowerName, borrowDate: r.borrowDate, ...data } }))
      })
      return p.plan
    },
  },

  inventory: {
    rows: () => db.inventoryItem.findMany({ orderBy: [{ room: 'asc' }, { name: 'asc' }] }),
    async plan(rows) {
      const p = planner()
      const key = (i: { name: string; room: string; condition: string }) =>
        JSON.stringify([i.name.toLowerCase(), i.room.toLowerCase(), i.condition])
      const existing = new Map((await db.inventoryItem.findMany()).map((i) => [key(i), i.id]))
      const seen = new Set<string>()
      eachRow('inventory', rows, p, (r, line) => {
        const condition = pick(r.condition, ['Baik', 'Rusak Ringan', 'Rusak Berat'], 'Baik')
        if (!condition) return p.fail(line, 'Kondisi harus Baik, Rusak Ringan, atau Rusak Berat')
        const data = {
          name: r.name.trim(),
          room: opt(r.room) ?? '-',
          condition,
          category: opt(r.category) ?? 'Lainnya',
          quantity: Math.max(1, int(r.quantity) ?? 1),
        }
        const k = key(data)
        if (seen.has(k)) return p.fail(line, 'Barang yang sama muncul dua kali')
        seen.add(k)
        const id = existing.get(k)
        if (id) p.update(() => db.inventoryItem.update({ where: { id }, data }))
        else p.add(() => db.inventoryItem.create({ data }))
      })
      return p.plan
    },
  },

  letters: {
    async rows() {
      const { format } = await letterSettings()
      const list = await db.letter.findMany({ orderBy: [{ date: 'asc' }, { id: 'asc' }] })
      return list.map((l) => ({ ...l, sequence: sequenceOf(l, format, l.date.slice(0, 4)) }))
    },
    async plan(rows) {
      const p = planner()
      const key = (number: string, date: string) => `${date.slice(0, 4)}|${number}`
      const existing = new Map(
        (await db.letter.findMany({ select: { id: true, number: true, date: true } })).map((l) => [key(l.number, l.date), l.id])
      )
      const seen = new Set<string>()
      eachRow('letters', rows, p, (r, line) => {
        const type = pick(r.type, ['keterangan', 'izin', 'pemberitahuan', 'undangan', 'rekomendasi'])
        const status = pick(r.status, ['draft', 'siap_cetak', 'sudah_tandatangan'], 'draft')
        if (!type) return p.fail(line, 'Jenis surat tidak dikenal')
        if (!status) return p.fail(line, 'Status tidak dikenal')
        if (!isDate(r.date)) return p.fail(line, 'Tanggal tidak terbaca')
        const number = r.number.trim()
        const k = key(number, r.date)
        if (seen.has(k)) return p.fail(line, `Nomor ${number} muncul dua kali`)
        seen.add(k)
        const data = {
          date: r.date,
          type,
          status,
          title: r.title.trim(),
          recipient: r.recipient.trim(),
          content: r.content ?? '',
          ...(int(r.sequence) && { sequence: int(r.sequence) }),
        }
        const id = existing.get(k)
        if (id) p.update(() => db.letter.update({ where: { id }, data }))
        else p.add(() => db.letter.create({ data: { number, ...data } }))
      })
      return p.plan
    },
  },

  ppdb: {
    rows: () => db.ppdbApplicant.findMany({ orderBy: { regNumber: 'asc' } }),
    async plan(rows) {
      const p = planner()
      const all = await db.ppdbApplicant.findMany({ select: { regNumber: true, fullName: true, birthDate: true } })
      const existing = new Set(all.map((a) => a.regNumber))
      const person = (name: string, birth: string | null) => `${name.trim().toLowerCase()}|${birth ?? ''}`
      const people = new Set(all.map((a) => person(a.fullName, a.birthDate)))
      const defaultYear = ppdbYearOf(await db.school.findUnique({ where: { id: 'school' } }))
      let next = all.length
      const seen = new Set<string>()
      eachRow('ppdb', rows, p, (r, line) => {
        const gender = pick(r.gender, ['L', 'P'])
        const status = pick(r.status, ['Menunggu', 'Diterima', 'Ditolak'], 'Menunggu')
        if (!gender) return p.fail(line, 'L/P harus L atau P')
        if (!status) return p.fail(line, 'Status harus Menunggu, Diterima, atau Ditolak')
        const academicYear = opt(r.academicYear) ?? defaultYear
        const data = {
          fullName: r.fullName.trim(),
          gender,
          status,
          academicYear,
          nisn: opt(r.nisn),
          birthPlace: opt(r.birthPlace),
          birthDate: isDate(r.birthDate) ? r.birthDate : null,
          previousSchool: opt(r.previousSchool),
          address: opt(r.address),
          parentName: opt(r.parentName),
          parentPhone: opt(r.parentPhone),
          testScore: opt(r.testScore),
          notes: opt(r.notes),
          registeredAt: isDate(r.registeredAt) ? r.registeredAt : new Date().toISOString().slice(0, 10),
        }
        let regNumber = opt(r.regNumber)
        if (regNumber && seen.has(regNumber)) return p.fail(line, `No ${regNumber} muncul dua kali`)
        if (regNumber && existing.has(regNumber)) {
          const where = { regNumber }
          seen.add(regNumber)
          return p.update(() => db.ppdbApplicant.update({ where, data }))
        }
        // tanpa nomor: nama + tanggal lahir yang sama dianggap sudah terdaftar
        if (!regNumber && people.has(person(data.fullName, data.birthDate))) return p.skip()
        while (!regNumber || existing.has(regNumber) || seen.has(regNumber)) {
          regNumber = `PPDB-${academicYear.split('/')[0]}-${String(++next).padStart(3, '0')}`
        }
        const created = regNumber
        seen.add(created)
        people.add(person(data.fullName, data.birthDate))
        p.add(() => db.ppdbApplicant.create({ data: { regNumber: created, ...data } }))
      })
      return p.plan
    },
  },

  announcements: {
    async rows() {
      const list = await db.announcement.findMany({ orderBy: { date: 'asc' } })
      return list.map((a) => ({ ...a, pinned: a.pinned ? 'ya' : 'tidak', date: a.date.toISOString().slice(0, 10) }))
    },
    async plan(rows) {
      const p = planner()
      const key = (title: string, date: string) => JSON.stringify([title, date])
      const existing = new Map(
        (await db.announcement.findMany()).map((a) => [key(a.title, a.date.toISOString().slice(0, 10)), a.id])
      )
      const seen = new Set<string>()
      eachRow('announcements', rows, p, (r, line) => {
        const priority = pick(r.priority, ['normal', 'penting', 'info'], 'normal')
        if (!priority) return p.fail(line, 'Prioritas harus normal, penting, atau info')
        const day = isDate(r.date) ? r.date : new Date().toISOString().slice(0, 10)
        const k = key(r.title.trim(), day)
        if (seen.has(k)) return p.fail(line, 'Pengumuman yang sama muncul dua kali')
        seen.add(k)
        const data = {
          title: r.title.trim(),
          content: r.content.trim(),
          author: r.author.trim(),
          priority,
          pinned: r.pinned?.trim().toLowerCase() === 'ya',
        }
        const id = existing.get(k)
        if (id) p.update(() => db.announcement.update({ where: { id }, data }))
        else p.add(() => db.announcement.create({ data: { ...data, date: new Date(day) } }))
      })
      return p.plan
    },
  },

  school: {
    rows: () => db.school.findMany({ where: { id: 'school' } }),
    async plan(rows) {
      const p = planner()
      const data = Object.fromEntries(
        ENTITIES.school.columns.flatMap((c) => (rows[0]?.[c.key]?.trim() ? [[c.key, rows[0][c.key].trim()]] : []))
      )
      if (!Object.keys(data).length) p.fail(2, 'Tidak ada isian')
      else p.update(() => db.school.update({ where: { id: 'school' }, data }))
      return p.plan
    },
  },

  'rapor-notes': {
    rows: async () => [],
    async plan(rows, ctx) {
      const p = planner()
      const semester = ctx.params.get('semester') ?? ''
      const academicYear = ctx.params.get('year') ?? ''
      if (!['1', '2'].includes(semester) || !/^\d{4}\/\d{4}$/.test(academicYear)) {
        p.fail(1, 'Semester / tahun ajaran tidak valid')
        return p.plan
      }
      const students = await studentsByNis(ctx)
      const notes = await db.raporNote.findMany({ where: { semester, academicYear } })
      const old = new Map(notes.map((n) => [n.studentId, n.waliNote ?? '']))
      eachRow('rapor-notes', rows, p, (r, line) => {
        const student = students.get(r.nis.trim())
        const waliNote = r.waliNote?.trim() ?? ''
        if (!student) return p.fail(line, `NIS ${r.nis} tidak ditemukan`)
        // kosong tidak menghapus catatan yang sudah ada
        if (!waliNote || old.get(student.id) === waliNote) return p.skip()
        const op = () =>
          db.raporNote.upsert({
            where: { studentId_semester_academicYear: { studentId: student.id, semester, academicYear } },
            update: { waliNote },
            create: { studentId: student.id, semester, academicYear, waliNote },
          })
        if (old.has(student.id)) p.update(op)
        else p.add(op)
      })
      return p.plan
    },
  },
}
