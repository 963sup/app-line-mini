import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  expenseClaimRepositoryAccess,
  manageExpenseClaim,
  type ExpenseClaimCommand,
  type ExpenseClaimReference,
  summarizeApprovedClaims,
} from '../../../contexts/finance/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { expenseClaimStore } from '../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

async function expenseClaimInScope(
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  command: ExpenseClaimCommand,
) {
  const { repositoryId } = command
  if (repositoryId === undefined) return { status: 'not-found' } as const
  const repository = await readRepositorySummary(scope, repositoryId, subject)
  if (!repository || repository.ownerId !== command.ownerId) return { status: 'not-found' } as const
  return manageExpenseClaim(
    command,
    expenseClaimRepositoryAccess(repository, subject),
    expenseClaimStore(db, tx, { ...command, repositoryId }, repository.ownerGeneration),
    (ref) => contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId),
  )
}

export function performExpenseClaim(
  { subject }: Principal,
  command: ExpenseClaimCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      expenseClaimInScope(db, tx, scope, subject, command),
    ),
  )
}

export function performExpenseClaimSummary(
  { subject }: Principal,
  references: readonly ExpenseClaimReference[],
  db = adminFirestore(),
) {
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => ({
        status: 'ok' as const,
        totals: await summarizeApprovedClaims(references, async (reference) => {
          const result = await expenseClaimInScope(db, tx, scope, subject, {
            ...reference,
            action: 'read',
          })
          if (result.status === 'ok') return result.record
        }),
      })),
    { readOnly: true },
  )
}
