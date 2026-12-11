import type { EventFact, VersionedOccurrence } from '../../../../core/event/fact.ts'
export function issueText(value: unknown, required: boolean) {
  if (typeof value !== 'string' || value.length > 8192 || (required && !value.trim()))
    throw new Error('Issue 內容長度無效')
  return value.trim()
}

export type CloseReason = 'completed' | 'not_planned' | 'duplicate'

export type IssueClosed = EventFact<'issue.closed'> &
  VersionedOccurrence & {
    repositoryId: string
    issueId: string
    number: number
    actorId: string
    reason: CloseReason
  }

export type IssueChange =
  | { action: 'assign'; assigneeId: string | null }
  | { action: 'close'; reason: CloseReason }
  | { action: 'reopen' }

type IssueState = { assigneeId: string | null; closeReason: CloseReason | null; version: number }

export function initialIssueState(): IssueState {
  return { assigneeId: null, closeReason: null, version: 1 }
}

export function changeIssue(state: IssueState, version: number, command: IssueChange) {
  if (state.version !== version) return undefined
  const next = { ...state, version: version + 1 }
  switch (command.action) {
    case 'assign':
      return { ...next, assigneeId: command.assigneeId }
    case 'close':
      return state.closeReason === null ? { ...next, closeReason: command.reason } : undefined
    case 'reopen':
      return state.closeReason !== null ? { ...next, closeReason: null } : undefined
  }
}
