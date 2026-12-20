import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type Announcement = {
  id: string
  version: number
  title: string
  body: string
  state: 'published' | 'withdrawn'
}

export type AnnouncementReference = { ownerId: string; repositoryId: string; id: string }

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
