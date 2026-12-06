export type CloseReason = 'completed' | 'not_planned' | 'duplicate'

export type IssueEvidence = {
  documentId: string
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
  relations?: IssueRelation[]
  evidence?: IssueEvidence[]
  assigneeId: string | null
  closeReason: CloseReason | null
  version: number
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
  return repositoryWorkflows.find(workflow => workflow.id === value)
}

export type AchievementRun = {
  trigger: IssueClosed
  workflow: 'evaluate-issue-achievement' | WorkflowId
  workflowVersion: 1
  conclusion: 'success'
  result: 'recorded' | 'earned' | 'already-earned' | 'not-applicable'
}

export type { AttendanceEvent, AttendanceInput, AttendanceSession } from './attendance.ts'
export type RepositoryEvent = IssueClosed | import('./attendance.ts').AttendanceEvent
