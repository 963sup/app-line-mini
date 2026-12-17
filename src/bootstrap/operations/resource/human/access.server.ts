import { isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import { participationAccess } from '../../../../contexts/resource/contracts/application.ts'
import type { firestoreTransaction } from '../../../../infrastructure/index.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'

export async function repositoryActivityAccess(
  { db, transaction }: ReturnType<typeof firestoreTransaction>,
  repositoryId: string,
  subject: string,
  ownerId: string,
) {
  if (subject !== ownerId && !isOrganizationId(ownerId)) return undefined
  const access = await firestoreRepositories(db).activityPermission(
    transaction,
    repositoryId,
    subject,
  )
  return participationAccess(subject, ownerId, access)
}
