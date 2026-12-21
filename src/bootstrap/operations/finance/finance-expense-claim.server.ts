import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { contentFileRevisionExists } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { repositoryExpenses } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type {
  ExpenseClaimCommand,
  ExpenseClaimReference,
  MajorSubmission,
} from '../../../contexts/operations/contracts/resource-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  expenseClaimStore,
  listExpenseClaims,
} from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-expense-claim.server.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { readRepositorySummary } from '../repository/repository-collaboration.server.ts'

function claims(scope: TransactionScope, subject: string) {
  return repositoryExpenses(subject, {
    repository: (id) => readRepositorySummary(scope, id, subject),
    store: expenseClaimStore.bind(undefined, scope),
    list: listExpenseClaims.bind(undefined, scope),
    evidence: (id, ref) => contentFileRevisionExists(scope, id, ref.fileId, ref.revisionId),
  })
}

export function performExpenseClaim(
  { subject }: Principal,
  command: ExpenseClaimCommand | MajorSubmission,
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run((scope) => claims(scope, subject).operate(command))
}

export function performExpenseClaimSummary(
  { subject }: Principal,
  references: ReadonlyArray<ExpenseClaimReference>,
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, (scope) => claims(scope, subject).summary(references))
}

/** Lists only currently readable claims; review affordances derive from Finance policy. */
export function performExpenseClaimList(
  { subject }: Principal,
  input: { ownerId: string; repositoryId: string; subject: string; cursor?: string },
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject))
    return Promise.resolve({ status: 'forbidden' } as const)
  return readFirestoreSnapshot(db, (scope) => claims(scope, subject).list(input))
}
