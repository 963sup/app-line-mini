import type {
  InboxFilter,
  ReadInbox,
} from '../../../../../communication/notification/contracts/index.ts'

export async function readInbox(read: ReadInbox, filter?: InboxFilter) {
  return { status: 'ok', ...(await read(filter)) } as const
}
