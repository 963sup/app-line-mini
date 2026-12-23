import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type {
  CollaborationReason,
  ThreadState,
} from '../../domain/notification-inbox-thread.aggregate.ts'
import type {
  ActiveWatch,
  WatchKind,
} from '../../domain/notification-subscription-repository-watch.aggregate.ts'

export type CollaborationFact = {
  type: string
  repositoryId: string
  resourceKind: WatchKind
  resourceId: string
  actorId: string
  occurredAt: number
  collaborationRevision: number
  mentionedUserIds: ReadonlyArray<string>
  participantIds: ReadonlyArray<string>
  reviewRequestedId?: string
  excludedRecipientIds?: ReadonlyArray<string>
}
export type CollaborationCandidate = { recipientId: string; reason: CollaborationReason }

export type CandidatePage = { candidates: Array<CollaborationCandidate>; next?: string }

/** Consumer chooses reasons; each source supplies current access and a bounded candidate page. */
export interface CollaborationDependencies {
  readWatch: (
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
  ) => Promise<ActiveWatch | undefined>
  participants: (
    scope: TransactionScope,
    fact: CollaborationFact,
    cursor?: string,
  ) => Promise<{ recipients: Array<string>; next?: string }>
  subscribed: (
    scope: TransactionScope,
    fact: CollaborationFact,
    cursor?: string,
  ) => Promise<CandidatePage>
  watchers: (
    scope: TransactionScope,
    fact: CollaborationFact,
    cursor?: string,
  ) => Promise<CandidatePage>
  exists: (scope: TransactionScope, recipientId: string) => Promise<boolean>
  visible: (
    scope: TransactionScope,
    fact: CollaborationFact,
    recipientId: string,
  ) => Promise<unknown>
  read: (
    scope: TransactionScope,
    fact: CollaborationFact,
    recipientId: string,
  ) => Promise<ThreadState | undefined>
  save: (
    scope: TransactionScope,
    fact: CollaborationFact,
    recipientId: string,
    state: ThreadState,
  ) => void | Promise<void>
}
