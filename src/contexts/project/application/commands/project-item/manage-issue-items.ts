import type { ManageIssueItems } from '../../ports/out/project-item/manage-issue-items.ts'

export type ManageIssueItemsCommand =
  | { action: 'add'; issueId: string }
  | { action: 'remove'; itemId: string }

/** 跨庫收錄須有專案管理資格；解除僅依專案項目，來源撤權後仍可移除。 */
export async function manageIssueItems(
  command: ManageIssueItemsCommand,
  access: { canManage: boolean; items: ManageIssueItems } | undefined,
) {
  if (!access) return { status: 'not-found' } as const
  if (!access.canManage) return { status: 'forbidden' } as const
  const store = access.items
  if (command.action === 'remove') {
    return (await store.remove(command.itemId))
      ? ({ status: 'ok' } as const)
      : ({ status: 'not-found' } as const)
  }
  const itemId = await store.add(command.issueId)
  if (itemId === null) return { status: 'not-found' } as const
  return itemId ? ({ status: 'ok', itemId } as const) : ({ status: 'conflict' } as const)
}
