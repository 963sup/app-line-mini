import type { CommentReactionChange } from '../repository/comment-reactions.ts'
import { canAdvanceVersion } from '../../../../../core/resource/version.ts'

type DiscussionState = {
  version: number
  closed: boolean
  question: boolean
  answerId: string | null
}

export type DiscussionChange =
  | { action: 'close' | 'reopen' | 'clear-answer'; version: number }
  | { action: 'answer'; version: number; commentId: string }

export function initialDiscussionState(
  format: 'open' | 'question' | 'announcement',
): DiscussionState {
  return { version: 1, closed: false, question: format === 'question', answerId: null }
}

export function changeDiscussion(current: DiscussionState, command: DiscussionChange) {
  if (current.version !== command.version || !canAdvanceVersion(current.version)) return undefined
  const version = current.version + 1
  if (command.action === 'answer')
    return current.question ? { answerId: command.commentId, version } : undefined
  if (command.action === 'clear-answer')
    return current.answerId !== null ? { answerId: null, version } : undefined
  const closed = command.action === 'close'
  return closed === current.closed ? undefined : { closed, version }
}

export function canPostDiscussionComment(
  current: DiscussionState,
  parent: 'none' | 'comment' | 'reply' | 'missing',
) {
  return !current.closed && (parent === 'none' || parent === 'comment')
}

/** 討論留言編輯及刪除採單筆版本，不改變父留言關係或討論版本。 */
export type DiscussionCommentChange =
  | { action: 'edit-comment'; commentId: string; expectedVersion: number; body: string }
  | { action: 'delete-comment'; commentId: string; expectedVersion: number }
  | { action: 'moderate-comment'; commentId: string; expectedVersion: number }

/** 採納答案須由原有管理操作解除後才能改寫，避免暗中變更已採納內容。 */
export function changeDiscussionComment(
  discussion: DiscussionState,
  current: { authorId?: string; version?: number; deleted?: boolean },
  actorId: string,
  command: DiscussionCommentChange,
  canModerate = false,
) {
  const version = current.version ?? 1
  const authorized =
    command.action === 'moderate-comment'
      ? canModerate && current.authorId !== actorId
      : current.authorId === actorId
  if (
    discussion.closed ||
    discussion.answerId === command.commentId ||
    !authorized ||
    current.deleted ||
    version !== command.expectedVersion ||
    !canAdvanceVersion(version)
  )
    return undefined
  const body = command.action === 'edit-comment' ? command.body.trim() : ''
  if (command.action === 'edit-comment' && (!body || body.length > 8192)) return undefined
  return {
    version: version + 1,
    body,
    ...(command.action !== 'edit-comment'
      ? {
          deleted: true as const,
          deletedBy: actorId,
          moderated: command.action === 'moderate-comment',
        }
      : {}),
  }
}

/** Closed discussions and deleted comments are read-only. */
export function canReactToDiscussionComment(
  discussion: DiscussionState,
  current: { deleted?: boolean },
) {
  return !discussion.closed && !current.deleted
}

/** Publication revision is independent of conversation close/reopen and comment versions. */
export type DiscussionAnnouncementChange =
  | { action: 'revise-announcement'; version: number; title: string; body: string }
  | { action: 'withdraw-announcement'; version: number }

/** Only the current published version may change. Withdrawal is terminal. */
export function changeDiscussionAnnouncement(
  current: {
    title: string
    body: string
    announcementVersion?: number
    announcementWithdrawnAt?: number
  },
  command: DiscussionAnnouncementChange,
  now: number,
) {
  const version = current.announcementVersion ?? 1
  if (
    current.announcementWithdrawnAt !== undefined ||
    version !== command.version ||
    !canAdvanceVersion(version)
  )
    return
  if (command.action === 'withdraw-announcement') {
    return { announcementVersion: version + 1, announcementWithdrawnAt: now }
  }
  const title = command.title.trim(),
    body = command.body.trim()
  if (!title || title.length > 256 || !body || body.length > 8192) return
  return { title, body, announcementVersion: version + 1 }
}

/** 同一討論的具名操作，留言版本不等於討論版本。 */
export type DiscussionCommand =
  | {
      action: 'create-category'
      id: string
      name: string
      format: 'open' | 'question' | 'announcement'
    }
  | { action: 'start'; id: string; categoryId: string; title: string; body: string }
  | { action: 'create-issue'; discussionId: string; id: string }
  | { action: 'comment'; id: string; discussionId: string; body: string; parentId?: string }
  | (DiscussionCommentChange & { discussionId: string })
  | (CommentReactionChange & { discussionId: string })
  | (DiscussionChange & { discussionId: string })
  | (DiscussionAnnouncementChange & { discussionId: string })

/** Actor admission and the write snapshot must agree about the minimum capability. */
export function discussionAccess(action: DiscussionCommand['action']) {
  switch (action) {
    case 'start':
    case 'comment':
    case 'edit-comment':
    case 'delete-comment':
    case 'add-reaction':
    case 'remove-reaction':
      return 'read'
    case 'revise-announcement':
    case 'withdraw-announcement':
      return 'maintain'
    default:
      return 'write'
  }
}

export function discussionOpening(format: unknown) {
  if (format !== 'open' && format !== 'question' && format !== 'announcement') return
  return { format, permission: format === 'announcement' ? 'maintain' : 'read' } as const
}

export function sameDiscussionCategory(
  record: { repositoryId?: unknown; name?: unknown; format?: unknown },
  id: string,
  command: { name: string; format: string },
) {
  return (
    record.repositoryId === id && record.name === command.name && record.format === command.format
  )
}

/** A legacy receipt has only its original title/body. A withdrawn announcement cannot be replayed. */
export function sameDiscussionOpening(
  record: {
    announcementWithdrawnAt?: unknown
    repositoryId?: unknown
    categoryId?: unknown
    authorId?: unknown
    announcementCreationHash?: unknown
    title?: unknown
    body?: unknown
  },
  repositoryId: string,
  subject: string,
  intent: { categoryId: string; title: string; body: string },
  format: string,
  intentHash: string,
) {
  return (
    record.announcementWithdrawnAt === undefined &&
    record.repositoryId === repositoryId &&
    record.categoryId === intent.categoryId &&
    record.authorId === subject &&
    (format === 'announcement' && record.announcementCreationHash !== undefined
      ? record.announcementCreationHash === intentHash
      : record.title === intent.title && record.body === intent.body)
  )
}

export function sameDiscussionComment(
  record: {
    authorId?: unknown
    deleted?: unknown
    createBodyHash?: unknown
    body?: unknown
    parentId?: unknown
  },
  closed: boolean,
  subject: string,
  command: { body: string; parentId?: string },
  hash: (value: string) => string,
) {
  return (
    !closed &&
    record.authorId === subject &&
    !record.deleted &&
    (record.createBodyHash ?? hash(String(record.body))) === hash(command.body) &&
    record.parentId === command.parentId
  )
}

export function answerPublication(
  current: { answerId: string | null; collaborationRevision?: number },
  commentId: string,
  comment: { deleted?: unknown } | undefined,
) {
  if (!comment || comment.deleted) return
  if (current.answerId === commentId) return { publish: false } as const
  const previous = current.collaborationRevision ?? 0
  if (canAdvanceVersion(previous))
    return { publish: true, collaborationRevision: previous + 1 } as const
}

export function compareCategories(a: { name: string }, b: { name: string }) {
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase())
}
type Summary = { lastActivityAt?: number; number: number }
export function compareDiscussions(a: Summary, b: Summary) {
  return (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0) || b.number - a.number
}
type CommentTime = { createdAt?: number; id: string }
export function compareDiscussionComments(a: CommentTime, b: CommentTime) {
  return (
    (a.createdAt ?? Number.MAX_SAFE_INTEGER) - (b.createdAt ?? Number.MAX_SAFE_INTEGER) ||
    a.id.localeCompare(b.id)
  )
}
