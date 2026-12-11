import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { mentionedAccounts } from '../../../../contexts/repository/contracts/persistence.ts'
import { accountUserExists } from '../../../operations/account/collaboration.server.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Resolve only existing accounts that can read this source repository in the current transaction. */
export async function readableMentions(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
  body = '',
) {
  const repositories = firestoreRepositories(db)
  const checked = await Promise.all(
    mentionedAccounts(body).map(async (id) => {
      const exists = await withFirestoreTransactionScope(db, transaction, (atomic) =>
        accountUserExists(atomic, id),
      )
      return exists && (await repositories.readable(repositoryId, id, transaction)) ? id : null
    }),
  )
  return checked.filter((id) => id !== null)
}
