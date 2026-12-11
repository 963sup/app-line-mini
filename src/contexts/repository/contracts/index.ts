import type { EventFact, EventSubscription, VersionedOccurrence } from '../../../core/event/fact.ts'
import type { CloseReason, IssueClosed } from '../domain/issue/issue.ts'

export type { RepositoryRole } from './repository-role.ts'
export type { CloseReason, IssueChange, IssueClosed } from '../domain/issue/issue.ts'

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

export type Issue = {
  id: string
  repositoryId: string
  number: number
  title: string
  participants?: string[]
  comments?: { id: string; body: string; authorId: string }[]
  body?: string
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
export type ReadableIssueSource = IssueSource & { ownerId: string; repositoryName: string }
export type RepositoryAccessTarget = {
  repositoryId: string
  ownerId: string
  ownerVersion: number | null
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
  }

export { findWorkflow, repositoryWorkflows } from '../domain/actions/workflows.ts'
export type { WorkflowId, WorkflowRun } from '../domain/actions/workflows.ts'

export type { ActivitySessionEvent, ActivityInput, ActivitySession } from './activity.ts'
export type RepositoryEvent =
  IssueAssigned | IssueClosed | import('./activity.ts').ActivitySessionEvent
export interface RepositoryEventBus<Scope> {
  publish(scope: Scope, event: RepositoryEvent): void
  dispatch(event: RepositoryEvent): Promise<number>
}
export type RepositoryEventSubscription<Scope> = EventSubscription<Scope, RepositoryEvent>

export type { ActivityResult } from './activity.ts'

export { parseActivity } from './activity.ts'
