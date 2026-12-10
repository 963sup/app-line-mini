export type { RepositoryRole } from './operations/access/repository-role.ts'
export type CloseReason = 'completed' | 'not_planned' | 'duplicate'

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

export type IssueAssignment = {
  issueId: string
  version: number
  recipientId: string
  occurredAt: number
}

export type IssueAssigned = IssueAssignment & {
  actorId?: string
  type: 'issue.assigned'
  id: string
  repositoryId: string
}

export type IssueChange =
  | { action: 'assign'; assigneeId: string | null }
  | { action: 'close'; reason: CloseReason }
  | { action: 'reopen' }

export type IssueClosed = {
  type: 'issue.closed'
  id: string
  repositoryId: string
  issueId: string
  number: number
  version: number
  actorId: string
  occurredAt: number
  reason: CloseReason
}

export const issueClosureWorkflow = { id: 'record-issue-closure', name: 'Issue 關閉紀錄' } as const
// Only user-facing workflows belong in the Actions directory.
export type WorkflowId = string
export const repositoryWorkflows: readonly { id: WorkflowId; name: string }[] = []

export function findWorkflow(value: unknown) {
  return repositoryWorkflows.find((workflow) => workflow.id === value)
}

export type AchievementRun = {
  trigger: IssueClosed
  workflow: 'evaluate-issue-achievement' | WorkflowId
  workflowVersion: 1
  conclusion: 'success'
  result: 'recorded' | 'earned' | 'already-earned' | 'not-applicable'
}

export type { ActivitySessionEvent, ActivityInput, ActivitySession } from './activity.ts'
export type RepositoryEvent =
  IssueAssigned | IssueClosed | import('./activity.ts').ActivitySessionEvent
export interface RepositoryEventBus<Scope> {
  publish(scope: Scope, event: RepositoryEvent): void
  dispatch(event: RepositoryEvent): Promise<number>
}
export type RepositoryEventSubscription<Scope> = { name: string } & (
  | { type: 'issue.assigned'; handle(scope: Scope, event: IssueAssigned): unknown }
  | {
      type: IssueClosed['type']
      handle(scope: Scope, event: IssueClosed): unknown
    }
  | {
      type: import('./activity.ts').ActivitySessionEvent['type']
      handle(scope: Scope, event: import('./activity.ts').ActivitySessionEvent): unknown
    }
)

export type { ActivityResult } from './activity.ts'

export { parseActivity } from './activity.ts'
