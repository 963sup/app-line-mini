import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import { applyMention } from '../../../domain/inbox/thread.ts'
import type {
  IssueMentionDependencies,
  IssueMentionFact,
} from '../../ports/out/inbox/issue-mention.ts'

/** One recipient gets one effect per source content occurrence; all reads precede writes. */
export async function receiveIssueMention(
  scope: TransactionScope,
  event: IssueMentionFact,
  dependencies: IssueMentionDependencies,
) {
  const recipients = [...new Set(event.newMentionedUserIds)].filter((id) => id !== event.actorId)
  const changes = await Promise.all(
    recipients.map(async (recipientId) => {
      if (!(await dependencies.canRead(scope, event, recipientId))) return
      const current = await dependencies.readThread(scope, event, recipientId)
      const state = applyMention(current, event)
      if (state && state !== current) return { recipientId, state }
    }),
  )
  for (const change of changes)
    if (change) await dependencies.saveThread(scope, event, change.recipientId, change.state)
}
