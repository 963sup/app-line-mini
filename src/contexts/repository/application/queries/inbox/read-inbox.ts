import type { ReadInbox } from '../../ports/out/inbox/read-inbox.ts'
import type { InboxFilter } from '../../../contracts/index.ts'

export async function readInbox(read: ReadInbox, filter?: InboxFilter) {
  return { status: 'ok', ...(await read(filter)) } as const
}
