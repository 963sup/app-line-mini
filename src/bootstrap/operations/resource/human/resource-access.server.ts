import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-public.api.ts'
import { readParticipationAccess } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { activityReader } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'

export async function repositoryActivityAccess(
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
  ownerId: string,
) {
  return readParticipationAccess(subject, ownerId, isOrganizationId, () =>
    activityReader(scope, firestoreRepositories).permission(repositoryId, subject),
  )
}
