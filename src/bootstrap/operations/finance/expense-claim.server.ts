import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  expenseClaimRepositoryAccess,
  expenseClaimAccess,
  readExpenseClaim,
  submitExpenseClaim,
  manageExpenseClaim,
  type ExpenseClaimCommand,
  type ExpenseClaimReference,
  summarizeApprovedClaims,
} from '../../../contexts/finance/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  expenseClaimStore,
  listExpenseClaims,
} from '../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

type MajorSubmission = Omit<Extract<ExpenseClaimCommand, { action: 'submit' }>, 'amount'> & {
  amount: string
}

async function expenseClaimInScope(
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  command: ExpenseClaimCommand | MajorSubmission,
) {
  const { repositoryId } = command
  if (repositoryId === undefined) return { status: 'not-found' } as const
  const repository = await readRepositorySummary(scope, repositoryId, subject)
  if (!repository || repository.ownerId !== command.ownerId) return { status: 'not-found' } as const
  const access = expenseClaimRepositoryAccess(repository, subject)
  const store = expenseClaimStore(db, tx, { ...command, repositoryId }, repository.ownerGeneration)
  const evidenceExists = (ref: { fileId: string; revisionId: string }) =>
    contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId)
  if (command.action === 'submit') {
    if (typeof command.amount === 'string')
      return submitExpenseClaim(
        { ...command, amount: command.amount },
        access,
        store,
        evidenceExists,
      )
    return manageExpenseClaim({ ...command, amount: command.amount }, access, store, evidenceExists)
  }
  return manageExpenseClaim(command, access, store, evidenceExists)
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

/** Compatibility entry for decimal form input; Finance retains the same authorization and submission. */
export function performExpenseClaimMajorSubmission(
  { subject }: Principal,
  command: MajorSubmission,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      expenseClaimInScope(db, tx, scope, subject, command),
    ),
  )
}

/** Lists only currently readable claims; review affordances derive from Finance policy. */
export function performExpenseClaimList(
  { subject }: Principal,
  input: { ownerId: string; repositoryId: string; subject: string; cursor?: string },
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject))
    return Promise.resolve({ status: 'forbidden' } as const)
  const { ownerId, repositoryId, cursor } = input
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const repository = await readRepositorySummary(scope, repositoryId, subject)
        if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
        const access = expenseClaimRepositoryAccess(repository, subject)
        const eligibility = expenseClaimAccess(access)
        if (!eligibility.canRead) return { status: 'forbidden' } as const
        const page = await listExpenseClaims(
          db,
          tx,
          { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration },
          cursor,
        )
        const evidenceExists = (ref: { fileId: string; revisionId: string }) =>
          contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId)
        const rows = await Promise.all(
          page.records.map(async (row) => {
            const readable = await readExpenseClaim(row, access, evidenceExists)
            if (!readable) return
            return {
              id: row.id,
              title: row.description,
              version: row.version,
              expense: {
                amount: row.amount,
                currency: row.currency,
                state: row.state,
                canReview: readable.canReview,
              },
            }
          }),
        )
        return {
          status: 'ok',
          rows: rows.filter((row) => row !== undefined),
          nextCursor: page.nextCursor,
          canWrite: eligibility.canWrite,
        } as const
      }),
    { readOnly: true },
  )
}
