/** @publicServerContract */
import type { Principal } from '../../../core/identity/principal.ts'
import { isOrganizationId } from '../../../contexts/account/contracts/index.ts'
import { checkInAccess } from '../../../contexts/repository/contracts/application.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { adminFirestore, firestoreTransaction } from '../../../infrastructure/index.server.ts'
import type { ActivityInput } from '../../../contexts/repository/contracts/activity.ts'
import type { RepositoryEventBus } from '../../../contexts/repository/contracts/index.ts'
import {
  activity,
  writeRepositoryActivity,
} from '../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'

export function performActivity(
  { subject }: Principal,
  input: ActivityInput,
  events: RepositoryEventBus<TransactionScope>,
) {
  const db = adminFirestore()
  return activity(
    db,
    (tx, { repositoryId, ownerId }) =>
      repositoryActivityAccess({ db, transaction: tx }, repositoryId, subject, ownerId),
    events,
    subject,
    input,
  )
}

async function repositoryActivityAccess(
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
  return checkInAccess(subject, ownerId, access)
}

export function authorizeRepositoryCheckIn(
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
  ownerId: string,
) {
  return repositoryActivityAccess(firestoreTransaction(scope), repositoryId, subject, ownerId)
}

export function recordRepositoryCheckIn(
  scope: TransactionScope,
  access: NonNullable<Awaited<ReturnType<typeof authorizeRepositoryCheckIn>>>,
  events: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: Parameters<typeof writeRepositoryActivity>[5],
) {
  const { db, transaction } = firestoreTransaction(scope)
  return writeRepositoryActivity(
    db,
    transaction,
    access,
    events,
    subject,
    input,
    (tx, { repositoryId, ownerId }) =>
      repositoryActivityAccess({ db, transaction: tx }, repositoryId, subject, ownerId),
  )
}
