import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import { manageIssueItemsForActor as apply } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { ManageIssueItemsCommand } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function manageIssueItemsForActor(
  { subject }: Principal,
  command: ManageIssueItemsCommand & { projectId: string },
) {
  const store = firestoreProjects(adminFirestore())
  return apply(subject, command, {
    read: store.read,
    access: readResourceOwnerAccess,
    items: store.issueItems,
  })
}
