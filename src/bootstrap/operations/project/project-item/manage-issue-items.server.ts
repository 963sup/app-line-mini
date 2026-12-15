import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { manageIssueItems } from '../../../../contexts/project/contracts/application.ts'
import type { ManageIssueItemsCommand } from '../../../../contexts/project/contracts/application.ts'

export async function manageIssueItemsForActor(
  { subject }: Principal,
  command: ManageIssueItemsCommand & { projectId: string },
) {
  const store = firestoreProjects(adminFirestore())
  const owner = (await store.read(command.projectId))?.ownerId
  const scope = owner && (await readResourceOwnerAccess(subject, owner))
  return manageIssueItems(
    command,
    scope
      ? {
          canManage: scope.canManage,
          items: store.issueItems(command.projectId, subject, scope),
        }
      : undefined,
  )
}
