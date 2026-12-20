import type { Principal } from '../../../../core/identity/principal.ts'
import { randomUUID } from 'node:crypto'
import { runScopedFollowUp } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { FollowUpCommand } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { followUpStore } from '../../../../infrastructure/persistence/repository/firestore/follow-up.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import {
  createRepositoryIssue,
  readIssueSource,
  readRepositorySummary,
} from '../collaboration.server.ts'

/** Share the source read, destination creation and Run store in the same transaction. */
export function performFollowUp(
  { subject }: Principal,
  command: FollowUpCommand,
  work = firestoreUnitOfWork(),
) {
  const issueId = randomUUID()
  return work.run((scope) =>
    runScopedFollowUp(command, subject, issueId, {
      readOwner: () => readResourceOwnerAccess(subject, command.ownerId, scope),
      readRepository: (id) => readRepositorySummary(scope, id, subject),
      store: (ownership) => followUpStore(scope, command, ownership),
      readIssue: () => readIssueSource(scope, command.sourceIssueId),
      createIssue: (target, id, title) => createRepositoryIssue(scope, target, id, title),
    }),
  )
}
