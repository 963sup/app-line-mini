import { projectAccess } from '../../services/project/project-access.ts'
import type { ProjectAccess, ProjectOwner } from '../../services/project/project-access.ts'
import type { ManageIssueItemsCommand } from '../../ports/in/project-item/manage-issue-items.ts'
import type { ManageIssueItems } from '../../ports/out/project-item/manage-issue-items.ts'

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

/** An inclusion command uses the verified principal and rechecks the owner snapshot at commit. */
export async function manageIssueItemsForActor(
  subject: string,
  command: ManageIssueItemsCommand & { projectId: string },
  sources: ProjectAccess & {
    items: (projectId: string, subject: string, scope: ProjectOwner) => ManageIssueItems
  },
) {
  const owner = await projectAccess(subject, command.projectId, sources)
  return manageIssueItems(
    command,
    owner && {
      canManage: owner.canManage,
      items: sources.items(command.projectId, subject, owner),
    },
  )
}
