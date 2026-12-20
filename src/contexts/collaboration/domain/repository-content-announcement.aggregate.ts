import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type Announcement = Readonly<{
  id: string
  version: number
  title: string
  body: string
  state: 'published' | 'withdrawn'
}>

export type AnnouncementReference = Readonly<{ ownerId: string; repositoryId: string; id: string }>

export type AnnouncementCommand = AnnouncementReference &
  (
    | { action: 'read' }
    | { action: 'publish'; title: string; body: string }
    | { action: 'revise'; version: number; title: string; body: string }
    | { action: 'withdraw'; version: number }
  )

/** Uses a versioned state transition for withdrawal. An ID is scoped by the original owner and repository. */
export function changeAnnouncement(
  current: Announcement | undefined,
  command: Exclude<AnnouncementCommand, { action: 'read' }>,
): Announcement | undefined {
  if (current && current.id !== command.id) return
  if (command.action === 'publish') {
    if (current)
      return current.state === 'published' &&
        current.title === command.title &&
        current.body === command.body
        ? current
        : undefined
    return {
      id: command.id,
      title: command.title,
      body: command.body,
      version: 1,
      state: 'published',
    }
  }
  if (
    !current ||
    current.version !== command.version ||
    !canAdvanceVersion(current.version) ||
    current.state !== 'published'
  )
    return
  if (command.action === 'revise') {
    return { ...current, title: command.title, body: command.body, version: current.version + 1 }
  }
  return { ...current, version: current.version + 1, state: 'withdrawn' }
}

/** A withdrawn announcement is retained but is absent from current read results. */
export function isPublishedAnnouncement(record: Announcement) {
  return record.state === 'published'
}

export type RepositoryAccess = Readonly<{ canManage: boolean; archived: boolean }>

/** Write eligibility after the repository has granted full read access. */
export function canWriteAnnouncement({ canManage, archived }: RepositoryAccess) {
  return canManage && !archived
}

export function decideAnnouncement(
  current: Announcement | null | undefined,
  command: AnnouncementCommand,
  access: RepositoryAccess,
) {
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current || current.id !== command.id) return { status: 'not-found' } as const
    if (!isPublishedAnnouncement(current)) return { status: 'not-found' } as const

    return { status: 'ok', record: current } as const
  }
  if (!canWriteAnnouncement(access)) return { status: 'forbidden' } as const
  const next = changeAnnouncement(current, command)
  if (!next) return { status: 'conflict' } as const

  const write = next !== current ? next : undefined
  return next.state === 'withdrawn'
    ? ({ status: 'ok', write } as const)
    : ({ status: 'ok', record: next, write } as const)
}
