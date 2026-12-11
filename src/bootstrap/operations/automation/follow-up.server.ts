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
      const owner = await readResourceOwnerAccess(subject, command.ownerId, scope)
      if (!owner?.canManage) return { status: 'forbidden' } as const
      const [issue, source, destination] = await Promise.all([
        readIssueSource(scope, command.sourceIssueId),
        readRepositorySummary(scope, command.sourceRepositoryId, subject),
        readRepositorySummary(scope, command.destinationRepositoryId, subject),
      ])
      if (
        !issue ||
        issue.repositoryId !== command.sourceRepositoryId ||
        !source ||
        source.ownerId !== command.ownerId ||
        !destination ||
        destination.ownerId !== command.ownerId
      )
        return { status: 'not-found' } as const
      const target = {
        repositoryId: command.destinationRepositoryId,
        ownerId: owner.ownerId,
        ownerVersion: owner.ownerVersion,
        subject,
      }
      return runFollowUp(
        command,
        subject,
        {
          sourceClosed: issue.closeReason !== null,
          destinationWritable: destination.canWrite,
        },
        followUpStore(db, tx, command, {
          sourceGeneration: source.ownerGeneration,
          destinationGeneration: destination.ownerGeneration,
        }),
        issueId,
        (id, title) => createRepositoryIssue(scope, target, id, title),
      )
    }),
  )
}
