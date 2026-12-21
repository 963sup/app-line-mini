import type { RepositoryItemLocation } from '../domain/repository-item-location.vo.ts'
import type { CheckInOutEvent } from '../../operations/contracts/workforce-public.api.ts'

import type { AttemptObservation } from '../domain/repository-actions-delivery-attempt.entity.ts'

import type { Issue, IssueRelation } from '../domain/repository-issue-detail.entity.ts'

import type { CollaborationEvent } from '../domain/repository-collaboration-event.event.ts'

import type {
  EventFact,
  EventSubscription,
  VersionedOccurrence,
} from '../../../core/event/event-fact.core.ts'

import type { IssueClosed, IssueEdited } from '../domain/repository-issue.aggregate.ts'

export type { RepositoryRole } from './repository-role.schema.ts'
export { issueCloseReasons } from '../domain/repository-issue.aggregate.ts'
export type {
  IssueClosed,
  IssueEdited,
  IssueContentRevision,
} from '../domain/repository-issue.aggregate.ts'
export type {
  Issue,
  IssueEvidence,
  IssueRelation,
  IssueLocalTimelineChange,
  IssueTimelineEvent,
} from '../domain/repository-issue-detail.entity.ts'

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
} from '../domain/repository-actions-automations.service.ts'

export type { WorkflowId, WorkflowRun } from '../domain/repository-actions-workflows.aggregate.ts'
export type { CheckInOutEvent } from '../../operations/contracts/workforce-public.api.ts'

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

export type { CollaborationEvent } from '../domain/repository-collaboration-event.event.ts'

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

export {
  parseResourceNumber,
  type RepositoryItemLocation,
} from '../domain/repository-item-location.vo.ts'

/** Encoded root for non-router transports and matching an already encoded pathname. */
export function repositoryPath({
  ownerId,
  repositoryId,
}: Pick<RepositoryItemLocation, 'ownerId' | 'repositoryId'>) {
  return '/repositories/' + encodeURIComponent(ownerId) + '/' + encodeURIComponent(repositoryId)
}

export {
  visibilityInput,
  visibilityOutput,
  type VisibilityChange,
} from './repository-visibility.schema.ts'
export type { SetVisibility } from '../ports/outbound/repository-manage-repository.out-port.ts'
