import { changeAnnouncement } from '../../../domain/announcement/announcement.ts'
import type {
  Announcement,
  AnnouncementCommand,
} from '../../../domain/announcement/announcement.ts'
import type { AnnouncementStore } from '../../ports/out/announcement/announcement-store.ts'

/** A withdrawn announcement is retained but is absent from current read results. */
export function isPublishedAnnouncement(record: Announcement) {
  return record.state === 'published'
}

type RepositoryAccess = { canManage: boolean; archived: boolean }

/** Write eligibility after the repository has granted full read access. */
export function canWriteAnnouncement({ canManage, archived }: RepositoryAccess) {
  return canManage && !archived
}

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageAnnouncement(
  command: AnnouncementCommand,
  access: RepositoryAccess,
  store: AnnouncementStore,
) {
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current || current.id !== command.id) return { status: 'not-found' } as const
    if (!isPublishedAnnouncement(current)) return { status: 'not-found' } as const

    return { status: 'ok', record: current } as const
  }
  if (!canWriteAnnouncement(access)) return { status: 'forbidden' } as const
  const next = changeAnnouncement(current, command)
  if (!next) return { status: 'conflict' } as const

  if (next !== current) store.save(next)
  if (next.state === 'withdrawn') return { status: 'ok' } as const
  return { status: 'ok', record: next } as const
}
