import type { ReadInbox } from '../ports/out/read-inbox.ts'
export async function execute(read: ReadInbox) {
  return { status: 'ok', notices: await read() } as const
}
