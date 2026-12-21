import type { InboxFilter, ReadInbox } from '../contracts/notification-public.api.ts'

export async function readInbox(read: ReadInbox, filter?: InboxFilter) {
  return { status: 'ok', ...(await read(filter)) } as const
}
