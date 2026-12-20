import type { DiscussionReader } from '../ports/outbound/repository-read-discussions.out-port.ts'

export async function readDiscussions(read: DiscussionReader, number?: number) {
  if (number !== undefined) {
    const detail = await read.detail(number)
    return detail ? ({ status: 'ok', detail } as const) : ({ status: 'not-found' } as const)
  }
  const [categories, discussions] = await Promise.all([read.categories(), read.list()])
  return { status: 'ok', categories, discussions } as const
}

export async function readDiscussionView(
  read: DiscussionReader,
  number: number | undefined,
  access: { canManage: boolean; archived: boolean; canMaintain: boolean },
) {
  const result = await readDiscussions(read, number)
  // This presentation snapshot cannot authorize a mutation; each source command rechecks its role.
  return result.status === 'ok'
    ? {
        ...result,
        capabilities: {
          canManage: access.canManage && !access.archived,
          canPublishAnnouncement: access.canMaintain,
          archived: access.archived,
        },
      }
    : result
}
