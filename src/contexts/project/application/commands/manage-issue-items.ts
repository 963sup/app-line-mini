import type { Port } from '../ports/out/manage-issue-items.ts'

export type Command = { action: 'add'; issueId: string } | { action: 'remove'; itemId: string }

export async function execute(command: Command, store: Port) {
  if (command.action === 'remove') {
    return { status: (await store.remove(command.itemId)) ? 'ok' : 'not-found' }
  }
  const itemId = await store.add(command.issueId)
  return itemId ? { status: 'ok', itemId } : { status: 'conflict' }
}
