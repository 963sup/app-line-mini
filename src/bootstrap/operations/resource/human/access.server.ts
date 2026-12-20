import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-public.api.ts'
import { readParticipationAccess } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { activityReader } from '../../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'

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
