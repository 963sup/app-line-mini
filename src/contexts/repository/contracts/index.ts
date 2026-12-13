import type { CommentRevision } from '../domain/repository/comment-history.ts'
import type { CommentReaction } from './comment-reactions.ts'
import type { CollaborationEvent } from '../domain/repository/collaboration-event.ts'
import type { EventFact, EventSubscription, VersionedOccurrence } from '../../../core/event/fact.ts'
import type {
  CloseReason,
  IssueClosed,
  IssueEdited,
  IssueContentRevision,
} from '../domain/issue/issue.ts'

export type { RepositoryRole } from './repository-role.ts'
export type {
  CloseReason,
  IssueChange,
  IssueClosed,
  IssueEdited,
  IssueContentEdit,
  IssueContentRevision,
} from '../domain/issue/issue.ts'

export type IssueEvidence = {
  fileId: string
  revisionId: string
  version: number
  title: string
}

export type IssueRelation = {
  kind: 'blocks' | 'sub-issue'
  incoming: boolean
  repositoryId: string
  ownerId: string
  number: number
  title: string
}

/** 線性留言的來源讀取資料；不以目前 Issue 更新時間代替留言時間。 */
export type IssueComment = {
  id: string
  body: string
  authorId: string
  createdAt?: number
  version?: number
  updatedAt?: number
  deleted?: boolean
  reactions?: CommentReaction[]
  history?: CommentRevision[]
  moderated?: boolean
  deletedBy?: string
}

/** Local history facts have no delivery consumers; each source command records its own transition. */
export type IssueLocalTimelineChange =
  | { type: 'issue.reopened' }
  | { type: 'issue.unassigned'; recipientId: string }
  | { type: 'issue.labeled' | 'issue.unlabeled'; labelId: string; labelName: string }
  | { type: 'issue.milestoned' | 'issue.demilestoned'; milestoneId: string; milestoneName?: string }

/** 詳情僅揭露當前來源庫已保存的事實，不從狀態推測歷史。 */
export type IssueTimelineEvent = {
  id: string
  actorId?: string
  occurredAt: number
} & (
  | { type: 'issue.assigned'; recipientId: string }
  | { type: 'issue.closed'; reason: CloseReason }
  | { type: 'issue.edited'; contentRevision: number; titleChanged: boolean; bodyChanged: boolean }
  | IssueLocalTimelineChange
)

export type Issue = {
  id: string
  repositoryId: string
  number: number
  title: string
  participants?: string[]
  comments?: IssueComment[]
  timelineEvents?: IssueTimelineEvent[]
  body?: string
  contentRevision?: number
  collaborationRevision?: number
  contentHistory?: IssueContentRevision[]
  canEditContent?: boolean
  sourceDiscussionId?: string
  createdBy?: string
  createdAt?: number
  updatedAt?: number
  mentionedUserIds?: string[]
  relations?: IssueRelation[]
  evidence?: IssueEvidence[]
  assigneeId: string | null
  closeReason: CloseReason | null
  version: number
}

export type IssueSource = Pick<Issue, 'repositoryId' | 'number' | 'title' | 'closeReason'>
export type ReadableIssueSource = IssueSource & {
  ownerId: string
  repositoryName: string
  milestone?: {
    id: string
    number: number
    title: string
    dueOn: string | null
    state: 'open' | 'closed'
  }
}
/** Locates a source operation's observed scope; the transaction must reauthorize it. */
export type RepositoryAccessTarget = {
  repositoryId: string
  ownerId: string
  ownerVersion: number | null
  /** Pin the observed ownership generation when stale effects must not cross a transfer. */
  ownerGeneration?: number
  subject: string
}

export type IssueAssignment = VersionedOccurrence & {
  issueId: string
  recipientId: string
}

export type IssueAssigned = IssueAssignment &
  EventFact<'issue.assigned'> & {
    actorId?: string
    repositoryId: string
    collaborationRevision?: number
  }

export { findWorkflow, repositoryWorkflows } from '../domain/actions/workflows.ts'
export type { WorkflowId, WorkflowRun } from '../domain/actions/workflows.ts'

export type { CheckInOutEvent, ActivityInput, CheckInSession } from './activity.ts'
export type RepositoryEvent =
  | IssueAssigned
  | IssueClosed
  | IssueEdited
  | CollaborationEvent
  | import('./activity.ts').CheckInOutEvent
export interface RepositoryEventBus<Scope> {
  publish(scope: Scope, event: RepositoryEvent): void
  dispatch(event: RepositoryEvent): Promise<number>
}
export type RepositoryEventSubscription<Scope> = EventSubscription<Scope, RepositoryEvent> & {
  /** An explicitly paged consumer returns a continuation; its writes and cursor advance commit together. */
  page?: (scope: Scope, event: RepositoryEvent, cursor?: string) => Promise<string | undefined>
  recordAttempt?: (
    scope: Scope,
    event: RepositoryEvent,
    observation: import('../domain/actions/delivery-attempt.ts').AttemptObservation,
  ) => Promise<void> | void
}

export type { ActivityResult } from './activity.ts'

export { parseActivity } from './activity.ts'

export type { CommentReaction, CommentReactionChange } from './comment-reactions.ts'

export type { CommentRevision } from '../domain/repository/comment-history.ts'

export type {
  CollaborationEvent,
  CollaborationResourceKind,
  CollaborationEventType,
} from '../domain/repository/collaboration-event.ts'
