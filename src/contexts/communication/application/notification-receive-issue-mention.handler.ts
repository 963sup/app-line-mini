import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { applyThreadOccurrence } from '../domain/notification-inbox-thread.aggregate.ts'
import type {
  IssueMentionDependencies,
  IssueMentionFact,
} from '../ports/outbound/notification-issue-mention.out-port.ts'

/** One recipient gets one effect per source content occurrence; all reads precede writes. */
export async function receiveIssueMention(
  scope: TransactionScope,
  event: IssueMentionFact,
  dependencies: IssueMentionDependencies,
) {
  const recipients = [...new Set(event.newMentionedUserIds)].filter((id) => id !== event.actorId)
  const changes = await Promise.all(
    recipients.map(async (recipientId) => {
      if (!(await dependencies.accountUserExists(scope, recipientId))) return
      const sources = await dependencies.readVisibleIssueSources(
        scope,
        { byRepository: new Map([[event.repositoryId, [event.issueId]]]) },
        recipientId,
      )
      if (sources.get(event.issueId)?.repositoryId !== event.repositoryId) return
      if (
        (await dependencies.readWatch(scope, recipientId, event.repositoryId))?.policy.mode ===
        'ignored'
      )
        return
      const current = await dependencies.readThread(scope, event, recipientId)
      const state = applyThreadOccurrence(current, {
        stream: 'mentionRevision',
        revision: event.contentRevision,
        occurredAt: event.occurredAt,
      })
      if (state && state !== current) return { recipientId, state }
    }),
  )
  for (const change of changes)
    if (change) await dependencies.saveThread(scope, event, change.recipientId, change.state)
}
