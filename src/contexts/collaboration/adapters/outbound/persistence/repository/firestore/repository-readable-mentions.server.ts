import type { RepositoryProvider } from './repository-main.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { mentionedAccounts } from '../../../../../contracts/repository-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** Check the account in the transaction that owns the mention. */
export type AccountExists = (scope: TransactionScope, uid: string) => Promise<boolean>

/** Bound reader shared by Issue and Discussion. It returns only eligible recipients. */
export type ReadableMentions = (
  scope: TransactionScope,
  repositoryId: string,
  body: string | undefined,
  subject: string,
) => Promise<Array<string>>

/** Resolve only existing accounts that can read this source repository in the current transaction. */
export async function readableMentions(
  firestoreRepositories: RepositoryProvider,
  accountUserExists: AccountExists,
  teamRecipients: (
    scope: TransactionScope,
    ownerId: string,
    actor: string,
    body: string,
  ) => Promise<Array<string>>,
  scope: TransactionScope,
  repositoryId: string,
  body = '',
  subject: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const repositories = firestoreRepositories(db)
  const recipients = new Set(mentionedAccounts(body))
  if (body.includes('@') && body.includes('/')) {
    const access = await repositories.permission(transaction, repositoryId, subject)
    if (access?.canRead)
      for (const uid of await teamRecipients(scope, access.ownerId, subject, body))
        recipients.add(uid)
  }
  const checked: Array<string | null> = []
  const users = [...recipients]
  for (let offset = 0; offset < users.length; offset += 20)
    checked.push(
      ...(await Promise.all(
        users.slice(offset, offset + 20).map(async (id) => {
          const exists = await accountUserExists(scope, id)
          return exists && (await repositories.readable(repositoryId, id, transaction)) ? id : null
        }),
      )),
    )
  return checked.filter((id) => id !== null)
}
