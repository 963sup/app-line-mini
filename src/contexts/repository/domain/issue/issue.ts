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

/** 作者管理單筆留言的意圖；留言版本獨立於 Issue 工作狀態版本。 */
export type IssueCommentChange =
  | { action: 'edit-comment'; commentId: string; expectedVersion: number; body: string }
  | { action: 'delete-comment'; commentId: string; expectedVersion: number }

/** 未知作者或已刪除留言不得變更；既有讀權及封存由來源交易查核。 */
export function changeIssueComment(
  current: { authorId?: string; version?: number; deleted?: boolean },
  actorId: string,
  command: IssueCommentChange,
) {
  const version = current.version ?? 1
  if (current.authorId !== actorId || current.deleted || version !== command.expectedVersion)
    return undefined
  return {
    version: version + 1,
    body: command.action === 'edit-comment' ? issueText(command.body, true) : '',
    ...(command.action === 'delete-comment' ? { deleted: true as const } : {}),
  }
}
