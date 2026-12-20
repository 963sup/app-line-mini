/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { readProjectDateDeadline as deadline } from '../../../contexts/collaboration/contracts/project-application.api.ts'
import { projectDeadlineSource } from '../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts'
import { readResourceOwnerAccess } from '../iam/iam-resource-owner-access.server.ts'
import { readVisibleIssueSource } from '../repository/repository-collaboration.server.ts'
import { firestoreProjects } from '../../dependencies/project/firestore/project-main.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'

export function readProjectList(
  ownerId: string,
  subject: string,
  page?: { after?: string; limit: number },
): Promise<Array<{ id: string; ownerId: string; title: string; number: number }>> {
  return firestoreProjects(adminFirestore()).summaries(ownerId, subject, page)
}

export function readProjectDateDeadline(
  scope: TransactionScope,
  subject: string,
  projectId: string,
  itemId: string,
  fieldId: string,
) {
  return deadline(itemId, fieldId, {
    ...projectDeadlineSource(scope, projectId),
    access: (ownerId) => readResourceOwnerAccess(subject, ownerId, scope),
    issue: (id) => readVisibleIssueSource(scope, id, subject),
  })
}
export {
  hasOwnedProjects,
  readProjectBindingScope,
} from '../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts'
