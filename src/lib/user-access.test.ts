import { describe, expect, test } from 'bun:test'
import { MODULES } from './modules'
import { parseAllowedModules } from './user-access'

describe('parseAllowedModules', () => {
  test('menyimpan semua modul yang ada, termasuk jadwal pelajaran', () => {
    const keys = MODULES.map((m) => m.key)
    expect(keys).toContain('schedule')
    expect(JSON.parse(parseAllowedModules(keys)!)).toEqual(keys)
  })

  test('membuang kunci asing dan duplikat', () => {
    expect(parseAllowedModules(['grades', 'grades', 'xyz', 1])).toBe('["grades"]')
  })

  test('null = semua modul, bukan array = tidak valid', () => {
    expect(parseAllowedModules(null)).toBeNull()
    expect(parseAllowedModules('grades')).toBeUndefined()
  })
})
