import type { ActiveWatch } from '../../domain/notification-subscription-repository-watch.aggregate.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { ReadVisibleIssueSources } from '../../../collaboration/contracts/repository-public.api.ts'
import type { ThreadState } from '../../domain/notification-inbox-thread.aggregate.ts'

export type IssueMentionFact = {
  repositoryId: string
  issueId: string
  actorId: string
  contentRevision: number
  occurredAt: number
  newMentionedUserIds: ReadonlyArray<string>
}

/** Resolve current source access and personal Thread within the event's consumer scope. */
export interface IssueMentionDependencies {
  readWatch: (
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
  ) => Promise<ActiveWatch | undefined>
  accountUserExists: (scope: TransactionScope, recipientId: string) => Promise<boolean>
  readVisibleIssueSources: ReadVisibleIssueSources<TransactionScope>
  readThread: (
    scope: TransactionScope,
    event: IssueMentionFact,
    recipientId: string,
  ) => Promise<ThreadState | undefined>
  saveThread: (
    scope: TransactionScope,
    event: IssueMentionFact,
    recipientId: string,
    state: ThreadState,
  ) => void | Promise<void>
}
