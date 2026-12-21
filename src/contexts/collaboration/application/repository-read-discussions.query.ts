import type { DiscussionReader } from '../ports/outbound/repository-read-discussions.out-port.ts'

export async function readDiscussionView(
  read: DiscussionReader,
  number: number | undefined,
  access: { canManage: boolean; archived: boolean; canMaintain: boolean },
) {
  // This presentation snapshot cannot authorize a mutation; each source command rechecks its role.
  const capabilities = () => ({
    canManage: access.canManage && !access.archived,
    canPublishAnnouncement: access.canMaintain,
    archived: access.archived,
  })
  if (number !== undefined) {
    const detail = await read.detail(number)
    return detail
      ? ({ status: 'ok', detail, capabilities: capabilities() } as const)
      : ({ status: 'not-found' } as const)
  }
  const [categories, discussions] = await Promise.all([read.categories(), read.list()])
  return { status: 'ok', categories, discussions, capabilities: capabilities() } as const
}
