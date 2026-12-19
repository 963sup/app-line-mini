import type { TransactionScope } from '../../../../../../../core/transaction/scope.ts'
import type { ThreadState } from '../../../../domain/inbox/thread.ts'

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
  canRead: (
    scope: TransactionScope,
    event: IssueMentionFact,
    recipientId: string,
  ) => Promise<boolean>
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
