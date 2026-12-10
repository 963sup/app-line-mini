import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import {
  manageIssueItems,
  type ManageIssueItemsCommand,
} from '../../../../contexts/project/contracts/application.ts'

export async function manageIssueItemsForActor(
  { subject }: { subject: string },
  command: ManageIssueItemsCommand & { projectId: string },
) {
  const store = firestoreProjects(adminFirestore())
  const owner = (await store.read(command.projectId))?.ownerId
  const scope = owner && (await readResourceOwnerAccess(subject, owner))
  if (!scope) return { status: 'not-found' } as const
  if (!scope.canManage) return { status: 'forbidden' } as const
  if (command.action === 'add' && !(await store.hasReadableIssue(command.issueId, subject)))
    return { status: 'not-found' } as const
  return manageIssueItems(command, store.issueItems(command.projectId, subject, scope))
}
