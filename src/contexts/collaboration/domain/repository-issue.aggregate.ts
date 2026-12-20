import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type { EventFact, VersionedOccurrence } from '../../../core/event/event-fact.core.ts'

export function issueText(value: unknown, required: boolean) {
  if (typeof value !== 'string' || value.length > 8192 || (required && !value.trim()))
    throw new Error('Issue 內容長度無效')
  return value.trim()
}

/** Stable wire values. A closed Issue need not have been completed. */
export const issueCloseReasons = ['completed', 'not_planned', 'duplicate'] as const
export type CloseReason = (typeof issueCloseReasons)[number]

/** Accept only published close reasons. The request parser owns the default for an omitted reason. */
export function isIssueCloseReason(value: unknown): value is CloseReason {
  return issueCloseReasons.some((reason) => reason === value)
}

export type IssueClosed = EventFact<'issue.closed'> &
  VersionedOccurrence &
  Readonly<{
    repositoryId: string
    issueId: string
    number: number
    actorId: string
    reason: CloseReason
    collaborationRevision?: number
    participantIds?: Array<string>
  }>

export type IssueChange =
  | { action: 'assign'; assigneeId: string | null }
  | { action: 'close'; reason: CloseReason }
  | { action: 'reopen' }

type IssueState = { assigneeId: string | null; closeReason: CloseReason | null; version: number }

export function initialIssueState(): IssueState {
  return { assigneeId: null, closeReason: null, version: 1 }
}

export function changeIssue(state: IssueState, version: number, command: IssueChange) {
  if (state.version !== version || !canAdvanceVersion(version)) return undefined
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
  current: { authorId: string; version: number; deleted?: boolean },
  actorId: string,
  command: IssueCommentChange,
  canModerate = false,
) {
  const version = current.version
  const authorized =
    command.action === 'moderate-comment'
      ? canModerate && current.authorId !== actorId
      : current.authorId === actorId
  if (
    !authorized ||
    current.deleted ||
    version !== command.expectedVersion ||
    !canAdvanceVersion(version)
  )
    return undefined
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

/** Edit content without altering work state, assignment or comment versions. */
export type IssueContentEdit = Readonly<{
  action: 'edit'
  expectedContentRevision: number
  title: string
  body: string
}>
export type IssueContentRevision = Readonly<{
  revision: number
  title: string
  body: string
  replacedBy: string
  replacedAt: number
}>

/** A source occurrence carries no old or new plaintext; consumers resolve current source facts. */
export type IssueEdited = EventFact<'issue.edited'> &
  Readonly<{
    repositoryId: string
    issueId: string
    actorId: string
    number: number
    contentRevision: number
    titleChanged: boolean
    bodyChanged: boolean
    newMentionedUserIds: Array<string>
    collaborationRevision?: number
  }>

/** Determine the source-owned content edit capability, independently of work-state authority. */
export function canEditIssueContent(
  current: { createdBy?: string },
  actorId: string,
  canWrite: boolean,
) {
  return current.createdBy === actorId || canWrite
}

export function editIssueContent(
  current: { title: string; body?: string; contentRevision?: number; createdBy?: string },
  actorId: string,
  canWrite: boolean,
  command: IssueContentEdit,
) {
  if (!canEditIssueContent(current, actorId, canWrite)) return { status: 'forbidden' } as const
  const revision = current.contentRevision ?? 1
  if (revision !== command.expectedContentRevision) return { status: 'conflict' } as const
  const title = command.title.trim()
  if (!title || title.length > 512) return { status: 'invalid' } as const
  const body = issueText(command.body, false)
  const titleChanged = title !== current.title
  const bodyChanged = body !== (current.body ?? '')
  if ((titleChanged || bodyChanged) && !canAdvanceVersion(revision))
    return { status: 'conflict' } as const
  return {
    status: 'ok',
    title,
    body,
    contentRevision: revision + Number(titleChanged || bodyChanged),
    titleChanged,
    bodyChanged,
  } as const
}
