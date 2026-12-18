import type { InboxCursor, InboxSort } from './inbox-cursor.ts'
import type { CheckInOutEvent } from './activity.ts'
import type { AttemptObservation } from '../domain/actions/delivery-attempt.ts'
import type { CollaborationReason } from '../domain/inbox/thread.ts'
import type { CursorContinuation, CursorInput } from '../../../core/query/cursor.ts'
import type { RepositoryItemLocation } from '../../../core/resource/location.ts'
import type { Issue, IssueRelation } from '../domain/issue/read-model.ts'
import type { CollaborationEvent } from '../domain/repository/collaboration-event.ts'
import type { EventFact, EventSubscription, VersionedOccurrence } from '../../../core/event/fact.ts'
import type { IssueClosed, IssueEdited } from '../domain/issue/issue.ts'

export type { RepositoryRole } from './repository-role.ts'
export { issueCloseReasons } from '../domain/issue/issue.ts'
export type {
  CloseReason,
  IssueChange,
  IssueClosed,
  IssueEdited,
  IssueContentEdit,
  IssueContentRevision,
} from '../domain/issue/issue.ts'

export type {
  Issue,
  IssueEvidence,
  IssueRelation,
  IssueComment,
  IssueLocalTimelineChange,
  IssueTimelineEvent,
} from '../domain/issue/read-model.ts'

export type IssueSource = Pick<Issue, 'repositoryId' | 'number' | 'title' | 'closeReason'>
export type ReadableIssueSource = IssueSource & {
  ownerId: string
  repositoryName: string
  /** Only the explicitly requested, authorized induced graph. No edge to an omitted Issue. */
  graph?: {
    open: boolean
    outgoing: Array<{ kind: IssueRelation['kind']; targetId: string }>
    source?: Issue['sourceBlock']
    evidence: NonNullable<Issue['evidence']>
  }
  workPosition?: { templateKey: string; labelId: string; labelName: string }
  milestone?: {
    id: string
    number: number
    title: string
    dueOn: string | null
    state: 'open' | 'closed'
  }
}

/** A graph is all-or-nothing, across all visible project pages. */
export const issueGraphLimits = { issues: 600, relations: 1200, evidence: 120 } as const
export type IssueSourceSelection =
  | ReadonlyArray<string>
  | { byRepository: ReadonlyMap<string, ReadonlyArray<string>> }
export type IssueSourceProjection = 'source' | 'project' | 'graph'
export type ReadVisibleIssueSources<TScope> = (
  scope: TScope,
  selection: IssueSourceSelection,
  subject: string,
  projection?: IssueSourceProjection,
) => Promise<ReadonlyMap<string, ReadableIssueSource>>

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

export {
  collaborationRoutes,
  repositorySubscriptions,
  snapshotWorkflow,
} from '../domain/actions/automations.ts'
export { findWorkflow, repositoryWorkflows } from '../domain/actions/workflows.ts'
export type { WorkflowId, WorkflowRun } from '../domain/actions/workflows.ts'

export type { CheckInOutEvent, ActivityInput, CheckInSession } from './activity.ts'
export type RepositoryEvent =
  | IssueAssigned
  | IssueClosed
  | IssueEdited
  | CollaborationEvent
  | CheckInOutEvent
export interface RepositoryEventBus<TScope> {
  publish: (scope: TScope, event: RepositoryEvent) => void
  dispatch: (event: RepositoryEvent) => Promise<number>
}
export type RepositoryEventSubscription<TScope> = EventSubscription<TScope, RepositoryEvent> & {
  /** An explicitly paged consumer returns a continuation; its writes and cursor advance commit together. */
  page?: (scope: TScope, event: RepositoryEvent, cursor?: string) => Promise<string | undefined>
  recordAttempt?: (
    scope: TScope,
    event: RepositoryEvent,
    observation: AttemptObservation,
  ) => Promise<void> | void
}

export type { ActivityResult } from './activity.ts'

export { parseActivity } from './activity.ts'

export type {
  CommentReaction,
  CommentReactionChange,
} from '../domain/repository/comment-reactions.ts'

export type { CommentRevision } from '../domain/repository/comment-history.ts'

export type {
  CollaborationEvent,
  CollaborationResourceKind,
  CollaborationEventType,
} from '../domain/repository/collaboration-event.ts'
export type {
  HumanRecord,
  GroupCheckInIntent,
  GroupCheckInResult,
} from '../../resource/contracts/index.ts'

export type InboxGroup = 'date' | 'repository'
export type NotificationPanel = 'settings' | 'watching' | 'subscriptions' | 'invitations'

export type NotificationFilters = CursorInput<InboxCursor> & {
  view?: 'saved' | 'done'
  unread?: true
  repository?: string
  term?: string
  sort?: InboxSort
  group?: InboxGroup
  panel?: NotificationPanel
}

export type NotificationRepository = {
  repositoryId: string
  ownerId: string
  repositoryName: string
}

export type { InboxCursor, InboxFilter, InboxView, InboxSort } from './inbox-cursor.ts'
export type InboxPage = CursorContinuation<InboxCursor> & {
  notices: Array<AssignmentNotice>
  repositories?: Array<NotificationRepository & { count: number }>
  watching?: Array<NotificationRepository & { since: number }>
}

export type AssignmentNotice = RepositoryItemLocation & {
  threadId: string
  issueId?: string
  resourceKind?: 'pull' | 'discussion'
  resourceId?: string
  version: number
  occurredAt: number
  repositoryName: string
  title: string
  reason?: 'assignment' | CollaborationReason
  subscribed?: boolean
  resourceSubscribed?: boolean
  read: boolean
  saved: boolean
  done: boolean
}

export type LineGroupDelivery = {
  repositoryId: string
  revision: string
  groupId: string
}

export type LineGroupClosure = LineGroupDelivery & {
  eventId: string
  ownerId: string
  number: number
}

export { inboxCursorScope, isInboxCursor } from './inbox-cursor.ts'
export { repositoryPath } from '../../../core/resource/location.ts'

export type { AttachmentArchive } from '../application/ports/out/conversation/attachment-archive.ts'
export type { ConversationMediaProvider } from '../application/ports/out/conversation/source-processing.ts'
export type { ConversationResponsePorts } from '../application/ports/out/conversation/response-delivery.ts'
export type { SummaryProvider } from '../application/ports/out/conversation/summary-provider.ts'
export type {
  ConversationAttachment,
  ConversationEvent,
} from '../domain/conversation/conversation.ts'
export type { ConversationSummary } from '../domain/conversation/conversation.ts'
export type { CandidateProvider } from '../application/ports/out/conversation/candidate-provider.ts'
export { candidateChangeSchema } from './conversation-candidate.ts'
export { conversationMediaByteLimit } from '../domain/conversation/conversation.ts'
export type { ConversationInput } from '../application/ports/in/conversation/conversation-operation.ts'
export { vectorModel } from '../domain/conversation/vector-state.ts'
export type { PersonalCommand } from '../domain/conversation/personal.ts'
