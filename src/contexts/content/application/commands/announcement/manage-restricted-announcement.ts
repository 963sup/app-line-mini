import type { RestrictedAnnouncement } from '../../../domain/announcement/restricted-announcement.ts'

export type RestrictedAnnouncementStore = {
  /** Null blocks access to an ID from an earlier ownership generation. */
  read: () => Promise<RestrictedAnnouncement | undefined | null>
  save: (record: RestrictedAnnouncement) => void
}

/** Source access is checked in the same transaction as the destination operation. */
export async function manageRestrictedAnnouncement(
  command: { action: 'read' | 'adopt' } | { action: 'withdraw'; now: number },
  facts: RestrictedAnnouncement,
  access: { canManage: boolean; archived: boolean; subject: string },
  store: RestrictedAnnouncementStore,
) {
  if (!access.canManage || facts.sourceSubject !== access.subject || access.archived)
    return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'forbidden' } as const
  if (current && current.sourceSubject !== access.subject) return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  const record = current ?? facts
  if (!record.title.trim()) return { status: 'invalid' } as const
  if (command.action === 'withdraw' && record.withdrawnAt === undefined) {
    const withdrawn = { ...record, withdrawnAt: command.now }
    store.save(withdrawn)
    return { status: 'ok', record: withdrawn } as const
  }
  if (!current) store.save(record)
  return { status: 'ok', record } as const
}
