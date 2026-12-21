import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type {
  CollaborationCandidate,
  CollaborationFact,
} from '../../domain/notification-inbox-collaboration.service.ts'
import type { ThreadState } from '../../domain/notification-inbox-thread.aggregate.ts'

export type CandidatePage = { candidates: Array<CollaborationCandidate>; next?: string }

/** Consumer chooses reasons; each source supplies current access and a bounded candidate page. */
export interface CollaborationDependencies {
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
