import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageExpenseClaim,
  type ExpenseClaimCommand,
} from '../../../contexts/finance/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { expenseClaimStore } from '../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

export function performExpenseClaim(
  { subject }: Principal,
  command: ExpenseClaimCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const repository = await readRepositorySummary(scope, command.repositoryId, subject)
      if (!repository || repository.ownerId !== command.ownerId)
        return { status: 'not-found' } as const
      return manageExpenseClaim(
        command,
        {
          canManage: repository.ownerAccess?.canManage === true,
          organizationMember:
            repository.ownerId.startsWith('organization:') && !!repository.ownerAccess,
          archived: repository.archived,
          subject,
        },
        expenseClaimStore(db, tx, command, repository.ownerGeneration),
        (ref) => contentFileRevisionExists(scope, command.repositoryId, ref.fileId, ref.revisionId),
      )
    }),
  )
}
