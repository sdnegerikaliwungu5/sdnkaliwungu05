import { requireUser } from '@/lib/api-helpers'
import { canAccessModule } from '@/lib/modules'

/** semua akun yang diberi modul Jadwal boleh melihat dan menyusun jadwal */
export async function canSchedule(req: Request) {
  const user = await requireUser(req)
  if (!user) return false
  let modules: string[] | null = null
  try {
    modules = user.allowedModules ? (JSON.parse(user.allowedModules) as string[]) : null
  } catch {
    modules = []
  }
  return canAccessModule(modules, 'schedule')
}
