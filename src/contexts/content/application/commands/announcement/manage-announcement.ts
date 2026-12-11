import {
  changeAnnouncement,
  type AnnouncementCommand,
} from '../../../domain/announcement/announcement.ts'
import type { AnnouncementStore } from '../../ports/out/announcement/announcement-store.ts'

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageAnnouncement(
  command: AnnouncementCommand,
  { canManage, archived }: { canManage: boolean; archived: boolean },
  store: AnnouncementStore,
) {
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current) return { status: 'not-found' } as const
    if (current.state === 'withdrawn') return { status: 'not-found' } as const

    return { status: 'ok', record: current } as const
  }
  if (archived || !canManage) return { status: 'forbidden' } as const
  const next = changeAnnouncement(current, command)
  if (!next) return { status: 'conflict' } as const

  if (next !== current) store.save(next)
  if (next.state === 'withdrawn') return { status: 'ok' } as const
  return { status: 'ok', record: next } as const
}
