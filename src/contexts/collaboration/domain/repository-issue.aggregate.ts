import { changeComment } from './repository-comment-history.entity.ts'
import type { CommentChange } from './repository-comment-history.entity.ts'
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
  | { action: 'classify'; labels?: Array<string>; milestone?: number | null }
  | { action: 'close'; reason: CloseReason; duplicateIssueId?: string }
  | { action: 'reopen' }

type IssueState = { assigneeId: string | null; closeReason: CloseReason | null; version: number }

export function initialIssueState(): IssueState {
  return { assigneeId: null, closeReason: null, version: 1 }
}

export function changeIssue(state: IssueState, version: number, command: IssueChange) {
  if (state.version !== version || !canAdvanceVersion(version)) return undefined
  const next = { ...state, version: version + 1 }
  switch (command.action) {
    case 'classify':
      return command.labels !== undefined || command.milestone !== undefined ? next : undefined
    case 'assign':
      return { ...next, assigneeId: command.assigneeId }
    case 'close':
      return state.closeReason === null ? { ...next, closeReason: command.reason } : undefined
    case 'reopen':
      return state.closeReason !== null ? { ...next, closeReason: null } : undefined
  }
}

/** 作者管理單筆留言的意圖；留言版本獨立於 Issue 工作狀態版本。 */
export type IssueCommentChange = CommentChange

/** Author revision and moderator removal are distinct intents. A moderator cannot rewrite another author's text. */
export function changeIssueComment(
  current: { authorId: string; version: number; deleted?: boolean },
  actorId: string,
  command: IssueCommentChange,
  canModerate = false,
) {
  return changeComment(current, actorId, command, canModerate, (body) => issueText(body, true))
}

/** Issue reactions remain available on closed work, but never on a deleted comment. */
export function canReactToIssueComment(current: { deleted?: boolean }) {
  return !current.deleted
}

/** Edit content without altering work state, assignment or comment versions. */
export type IssueMetadata = Readonly<{
  workflowStatus?: 'Draft' | 'Backlog' | 'Todo' | 'In progress' | 'In review'
  issueType?: string
  issueFields?: Array<{ field_id: string; value: string | number }>
}>
export function issueMetadata(source: IssueMetadata) {
  return {
    ...(source.workflowStatus && { workflowStatus: source.workflowStatus }),
    ...(source.issueType && { issueType: source.issueType }),
    ...(source.issueFields && { issueFields: source.issueFields }),
  }
}
export type IssueContentEdit = Readonly<
  IssueMetadata & {
    action: 'edit'
    expectedContentRevision: number
    title: string
    body: string
  }
>
export type IssueContentRevision = Readonly<
  IssueMetadata & {
    revision: number
    title: string
    body: string
    replacedBy: string
    replacedAt: number
  }
>

/** A source occurrence carries no old or new plaintext; consumers resolve current source facts. */
export type IssueEdited = EventFact<'issue.edited'> &
  Readonly<{
    repositoryId: string
    issueId: string
    actorId: string
    number: number
    contentRevision: number
    titleChanged: boolean
    metadataChanged?: boolean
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
  current: IssueMetadata & {
    title: string
    body?: string
    contentRevision?: number
    createdBy?: string
  },
  actorId: string,
  canWrite: boolean,
  command: IssueContentEdit,
) {
  if (!canEditIssueContent(current, actorId, canWrite)) return { status: 'forbidden' } as const
  const metadata = issueMetadata(command)
  if (!canWrite && Object.keys(metadata).length) return { status: 'forbidden' } as const
  const previousFields = current.issueFields ?? []
  const metadataChanged =
    (metadata.workflowStatus !== undefined && metadata.workflowStatus !== current.workflowStatus) ||
    (metadata.issueType !== undefined && metadata.issueType !== current.issueType) ||
    (metadata.issueFields !== undefined &&
      (metadata.issueFields.length !== previousFields.length ||
        metadata.issueFields.some(
          (field) =>
            !previousFields.some(
              (old) => old.field_id === field.field_id && old.value === field.value,
            ),
        )))
  const revision = current.contentRevision ?? 1
  if (revision !== command.expectedContentRevision) return { status: 'conflict' } as const
  const title = command.title.trim()
  if (!title || title.length > 512) return { status: 'invalid' } as const
  const body = issueText(command.body, false)
  const titleChanged = title !== current.title
  const bodyChanged = body !== (current.body ?? '')
  if ((titleChanged || bodyChanged || metadataChanged) && !canAdvanceVersion(revision))
    return { status: 'conflict' } as const
  return {
    status: 'ok',
    title,
    body,
    contentRevision: revision + Number(titleChanged || bodyChanged || metadataChanged),
    titleChanged,
    bodyChanged,
    metadataChanged,
    metadata,
  } as const
}
