import type { Principal } from '../../../core/identity/principal.ts'
import { randomUUID } from 'node:crypto'
import {
  runFollowUp,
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

export function performFollowUp(
  { subject }: Principal,
  command: FollowUpCommand,
  db = adminFirestore(),
) {
  const issueId = randomUUID()
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const [owner, source, destination] = await Promise.all([
        readResourceOwnerAccess(subject, command.ownerId, scope),
        readRepositorySummary(scope, command.sourceRepositoryId, subject),
        readRepositorySummary(scope, command.destinationRepositoryId, subject),
      ])
      if (
        !source ||
        source.ownerId !== command.ownerId ||
        !destination ||
        destination.ownerId !== command.ownerId
      )
        return owner?.canManage
          ? ({ status: 'not-found' } as const)
          : ({ status: 'forbidden' } as const)
      const target = {
        repositoryId: command.destinationRepositoryId,
        ownerId: command.ownerId,
        ownerVersion: owner?.ownerVersion ?? null,
        subject,
      }
      return runFollowUp(
        command,
        subject,
        {
          canExecute: Boolean(owner?.canManage),
          destinationWritable: destination.canWrite,
        },
        followUpStore(db, tx, command, {
          sourceGeneration: source.ownerGeneration,
          destinationGeneration: destination.ownerGeneration,
        }),
        () => readIssueSource(scope, command.sourceIssueId),
        issueId,
        (id, title) => createRepositoryIssue(scope, target, id, title),
      )
    }),
  )
}
