import type { Principal } from '../../../../core/identity/principal.ts'
import type { ChangeRequest } from '../../../../contexts/repository/contracts/operations/insights/await-change.contract.ts'
import {
  adminFirestore,
  readFirestoreSnapshot,
  firestoreTransaction,
} from '../../../../infrastructure/index.server.ts'
import { awaitChange } from '../../../../infrastructure/persistence/firestore/await-change.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { readAccountOwnership } from '../../account/collaboration.server.ts'
import { evaluateResourceOwnerAccess } from '../../../../contexts/iam/contracts/application.ts'
import { checkInAccess } from '../../../../contexts/repository/contracts/application.ts'

/** Rules cannot traverse team ancestry. Use current effective IAM both before
 * subscribing and before returning a clock. Never accept an arbitrary path. */
export async function awaitChangeForActor(
  actor: Principal,
  input: ChangeRequest,
  signal: AbortSignal,
) {
  const denied = { status: 'forbidden' } as const
  const { subject, channel, id, since } = input
  if (actor.subject !== subject) return denied
  const db = adminFirestore()
  const authorize = () =>
    readFirestoreSnapshot(db, async (scope) => {
      if (channel === 'projects' || channel === 'repositories') {
        const facts = id === subject ? undefined : await readAccountOwnership(id, scope)
        const owner = evaluateResourceOwnerAccess(subject, id, facts)
        if (
          !owner ||
          (channel === 'repositories' &&
            !owner.canManage &&
            facts?.repositoryBasePermission === 'none')
        )
          return
        return (
          (channel === 'projects' ? 'projectDirectoryChanges/' : 'repositoryDirectoryChanges/') + id
        )
      }
      const { transaction } = firestoreTransaction(scope)
      const access = await firestoreRepositories(db).permission(transaction, id, subject)
      if (!access || (!access.canRead && !(channel === 'metadata' && access.summaryOnly))) return
      if (channel === 'traffic' && !access.maintainRole) return
      if (channel === 'activity') {
        const eligible = checkInAccess(subject, access.ownerId, access)
        if (!eligible) return
        if (!eligible.canManage) return 'repositories/' + id + '/activityChanges/' + subject
      }
      return 'repositories/' + id + '/changes/' + channel
    })
  const path = await authorize()
  if (!path) return denied
  const revision = await awaitChange(db, path, since, signal)
  if (signal.aborted) return denied
  if (revision !== since && (await authorize()) !== path) return denied
  return { status: 'ok', revision } as const
}
