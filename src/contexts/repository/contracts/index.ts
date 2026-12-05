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
