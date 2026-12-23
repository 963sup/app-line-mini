import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { applyThreadOccurrence } from '../domain/notification-inbox-thread.aggregate.ts'
import type { ThreadAssignment } from '../domain/notification-inbox-thread.aggregate.ts'
import type { IssueAssignmentDependencies } from '../ports/outbound/notification-issue-assignment.out-port.ts'

/** Consume only a recorded assignment for an existing recipient with current source access. */
export async function receiveIssueAssignment(
  scope: TransactionScope,
  event: ThreadAssignment,
  ports: IssueAssignmentDependencies,
) {
  const { issueId, recipientId, repositoryId, version, occurredAt } = event
  const assignment = await ports.findIssueAssignment(scope, issueId, version, recipientId)
  if (
    assignment?.issueId !== issueId ||
    assignment.version !== version ||
    assignment.occurredAt !== occurredAt ||
    assignment.recipientId !== recipientId
  )
    return
  if (!(await ports.accountUserExists(scope, recipientId))) return
  const source = await ports.readVisibleIssueSource(scope, issueId, recipientId)
  if (source?.repositoryId !== repositoryId) return
  if ((await ports.readWatch(scope, recipientId, repositoryId))?.policy.mode === 'ignored') return
  const current = await ports.readThread(scope, event, recipientId)
  const next = applyThreadOccurrence(current, { stream: 'version', revision: version, occurredAt })
  if (next && next !== current) await ports.saveThread(scope, event, recipientId, next)
}
