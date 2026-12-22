import { projectAccess } from './project-access.service.ts'
import type { ProjectAccess, ProjectOwner } from './project-access.service.ts'
import type { ManageIssueItemsCommand } from '../ports/inbound/project-manage-issue-items.in-port.ts'
import type { ManageIssueItems } from '../ports/outbound/project-manage-issue-items.out-port.ts'

/** An inclusion command uses the verified principal and rechecks the owner snapshot at commit. */
export async function manageIssueItemsForActor(
  subject: string,
  command: ManageIssueItemsCommand & {
    projectId: string
    address?: { ownerId: string; number: number }
  },
  sources: ProjectAccess & {
    items: (projectId: string, subject: string, scope: ProjectOwner) => ManageIssueItems
  },
) {
  const owner = await projectAccess(subject, command.projectId, sources)
  if (!owner || (command.address && command.address.ownerId !== owner.ownerId))
    return { status: 'not-found' } as const
  const store = sources.items(
    command.projectId,
    subject,
    command.address ? { ...owner, projectNumber: command.address.number } : owner,
  )
  if (!owner.canManage) return { status: 'forbidden' } as const
  // Removing an inclusion does not require source access.
  if (command.action === 'remove') {
    return (await store.remove(command.itemId))
      ? ({ status: 'ok' } as const)
      : ({ status: 'not-found' } as const)
  }
  const itemId = await store.add(command.issueId)
  if (itemId === null) return { status: 'not-found' } as const
  return itemId ? ({ status: 'ok', itemId } as const) : ({ status: 'conflict' } as const)
}
