import type { Principal } from '../../../core/identity/principal.ts'
import { randomUUID } from 'node:crypto'
import {
  runScopedFollowUp,
  type FollowUpCommand,
} from '../../../contexts/automation/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { followUpStore } from '../../../infrastructure/persistence/automation/firestore/follow-up.server.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import {
  createRepositoryIssue,
  readRepositorySummary,
  readIssueSource,
} from '../repository/collaboration.server.ts'

/** Share the source read, destination creation and Run store in the same transaction. */
export function performFollowUp(
  { subject }: Principal,
  command: FollowUpCommand,
  db = adminFirestore(),
) {
  const issueId = randomUUID()
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      runScopedFollowUp(command, subject, issueId, {
        readOwner: () => readResourceOwnerAccess(subject, command.ownerId, scope),
        readRepository: (id) => readRepositorySummary(scope, id, subject),
        store: (ownership) => followUpStore(db, tx, command, ownership),
        readIssue: () => readIssueSource(scope, command.sourceIssueId),
        createIssue: (target, id, title) => createRepositoryIssue(scope, target, id, title),
      }),
    ),
  )
}
