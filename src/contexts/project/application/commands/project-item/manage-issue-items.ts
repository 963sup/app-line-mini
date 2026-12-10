import type { ManageIssueItems } from '../../ports/out/project-item/manage-issue-items.ts'

export type ManageIssueItemsCommand =
  { action: 'add'; issueId: string } | { action: 'remove'; itemId: string }

export async function manageIssueItems(command: ManageIssueItemsCommand, store: ManageIssueItems) {
  if (command.action === 'remove') {
    return (await store.remove(command.itemId))
      ? ({ status: 'ok' } as const)
      : ({ status: 'not-found' } as const)
  }
  const itemId = await store.add(command.issueId)
  return itemId ? ({ status: 'ok', itemId } as const) : ({ status: 'conflict' } as const)
}
