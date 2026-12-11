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
  | { action: 'moderate-comment'; commentId: string; expectedVersion: number }

/** Author revision and moderator removal are distinct intents. A moderator cannot rewrite another author's text. */
export function changeIssueComment(
  current: { authorId?: string; version?: number; deleted?: boolean },
  actorId: string,
  command: IssueCommentChange,
  canModerate = false,
) {
  const version = current.version ?? 1
  const authorized =
    command.action === 'moderate-comment'
      ? canModerate && current.authorId !== actorId
      : current.authorId === actorId
  if (!authorized || current.deleted || version !== command.expectedVersion) return undefined
  return {
    version: version + 1,
    body: command.action === 'edit-comment' ? issueText(command.body, true) : '',
    ...(command.action !== 'edit-comment'
      ? {
          deleted: true as const,
          deletedBy: actorId,
          moderated: command.action === 'moderate-comment',
        }
      : {}),
  }
}

/** Issue reactions remain available on closed work, but never on a deleted comment. */
export function canReactToIssueComment(current: { deleted?: boolean }) {
  return !current.deleted
}
