import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type {
  AccessInvitation,
  InvitationCommand,
} from '../../../../../contracts/iam-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

/** Keep published document keys and token digests stable. No raw invitation token is persisted. */
export function invitationSnapshot(scope: TransactionScope, command: InvitationCommand) {
  const { db, transaction } = firestoreTransaction(scope)
  const key =
    command.action === 'send'
      ? stableTupleKey([command.target.ownerId, command.target.repositoryId ?? null, command.uid])
      : 'token' in command
        ? createHash('sha256')
            .update('repository-invitation:' + command.token)
            .digest('hex')
        : command.id
  const ref = db.collection('accessInvitations').doc(key)
  return {
    current: async () => (await transaction.get(ref)).data() as AccessInvitation | undefined,
    usedAttempt: async (attempt: string) =>
      (await transaction.get(ref.collection('attempts').doc(attempt))).exists,
    record: (value: AccessInvitation, previous?: AccessInvitation) => {
      if (previous) transaction.set(ref.collection('attempts').doc(previous.attempt), previous)
      transaction.set(ref, value)
    },
  }
}

/** Return persisted facts. Expiry and visibility depend on IAM's single read snapshot. */
export async function invitationRows(
  scope: TransactionScope,
  field: 'uid' | 'ownerId',
  id: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const rows = await transaction.get(db.collection('accessInvitations').where(field, '==', id))
  return rows.docs.map((doc) => ({ id: doc.id, invitation: doc.data() as AccessInvitation }))
}
