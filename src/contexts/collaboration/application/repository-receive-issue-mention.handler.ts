import type { ReadVisibleIssueSources } from '../contracts/repository-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { applyMention } from '../../communication/contracts/notification-public.api.ts'
import type {
  IssueMentionDependencies,
  IssueMentionFact,
} from '../../communication/contracts/notification-public.api.ts'

/** A mention only discloses the original Issue to an existing, currently eligible recipient. */
export async function canReceiveIssueMention(
  accountExists: (scope: TransactionScope, subject: string) => Promise<boolean>,
  visibleIssues: ReadVisibleIssueSources<TransactionScope>,
  scope: TransactionScope,
  fact: IssueMentionFact,
  recipientId: string,
) {
  if (!(await accountExists(scope, recipientId))) return false
  const sources = await visibleIssues(
    scope,
    { byRepository: new Map([[fact.repositoryId, [fact.issueId]]]) },
    recipientId,
  )
  return sources.get(fact.issueId)?.repositoryId === fact.repositoryId
}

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
