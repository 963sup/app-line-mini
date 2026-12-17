import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { isOrganizationId } from '../../../../contexts/iam/contracts/index.ts'
import { participationAccess } from '../../../../contexts/resource/contracts/application.ts'
import { activityReader } from '../../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'

export async function repositoryActivityAccess(
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
  ownerId: string,
) {
  if (subject !== ownerId && !isOrganizationId(ownerId)) return undefined
  const access = await activityReader(scope, firestoreRepositories).permission(
    repositoryId,
    subject,
  )
  return participationAccess(subject, ownerId, access)
}
