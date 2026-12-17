import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  expenseClaimRepositoryAccess,
  manageExpenseClaim,
  readExpenseClaims,
  submitExpenseClaim,
  summarizeApprovedClaims,
} from '../../../contexts/resource/contracts/application.ts'
import type {
  ExpenseClaimCommand,
  ExpenseClaimReference,
} from '../../../contexts/resource/contracts/application.ts'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import {
  expenseClaimStore,
  listExpenseClaims,
} from '../../../infrastructure/persistence/resource/firestore/expense-claim.server.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

type MajorSubmission = Omit<Extract<ExpenseClaimCommand, { action: 'submit' }>, 'amount'> & {
  amount: string
}

async function expenseClaimInScope(
  scope: TransactionScope,
  subject: string,
  command: ExpenseClaimCommand | MajorSubmission,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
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
  command: ExpenseClaimCommand | MajorSubmission,
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run((scope) => expenseClaimInScope(scope, subject, command))
}

export function performExpenseClaimSummary(
  { subject }: Principal,
  references: ReadonlyArray<ExpenseClaimReference>,
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, async (scope) => ({
    status: 'ok' as const,
    totals: await summarizeApprovedClaims(references, async (reference) => {
      const result = await expenseClaimInScope(scope, subject, {
        ...reference,
        action: 'read',
      })
      if (result.status === 'ok') return result.record
    }),
  }))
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
  return readFirestoreSnapshot(db, async (scope) => {
    const { transaction: tx } = firestoreTransaction(scope)

    const repository = await readRepositorySummary(scope, repositoryId, subject)
    if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
    const access = expenseClaimRepositoryAccess(repository, subject)
    return readExpenseClaims(
      access,
      () =>
        listExpenseClaims(
          db,
          tx,
          { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration },
          cursor,
        ),
      (ref) => contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId),
    )
  })
}
