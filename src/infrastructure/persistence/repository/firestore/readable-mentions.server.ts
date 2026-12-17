import type { RepositoryProvider } from './repository.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { mentionedAccounts } from '../../../../contexts/repository/contracts/persistence.ts'
import { withFirestoreTransactionScope } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'

/** Check the account in the transaction that owns the mention. */
export type AccountExists = (scope: TransactionScope, uid: string) => Promise<boolean>

/** Bound reader shared by Issue and Discussion. It returns only eligible recipients. */
export type ReadableMentions = (
  db: Firestore,
  tx: Transaction,
  repositoryId: string,
  body?: string,
) => Promise<Array<string>>

/** Resolve only existing accounts that can read this source repository in the current transaction. */
export async function readableMentions(
  firestoreRepositories: RepositoryProvider,
  accountUserExists: AccountExists,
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
