import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type CommentChange =
  | { action: 'edit-comment'; commentId: string; expectedVersion: number; body: string }
  | { action: 'delete-comment'; commentId: string; expectedVersion: number }
  | { action: 'moderate-comment'; commentId: string; expectedVersion: number }

/** 原作者可修訂或刪除；管理者只能移除他人內容。版本與歷史同屬留言。 */
export function changeComment(
  current: { authorId: string; version: number; deleted?: boolean },
  actorId: string,
  command: CommentChange,
  canModerate: boolean,
  editBody: (body: string) => string | undefined,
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
  const body = command.action === 'edit-comment' ? editBody(command.body) : ''
  if (body === undefined) return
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

/** Bounded previous text revisions of a live repository comment. The timestamp records replacement, not its original creation. */
export type CommentRevision = Readonly<{
  version: number
  body: string
  replacedAt: number
  replacedBy: string
}>

/** Retain at most 20 preceding texts (well within the Firestore document size limit at the existing 8192-character bound). */
export function retainCommentHistory(
  previous: ReadonlyArray<CommentRevision>,
  current: { version: number; body: string },
  actorId: string,
  occurredAt: number,
  deleted: boolean,
): Array<CommentRevision> {
  if (deleted) return []
  return [...previous, { ...current, replacedBy: actorId, replacedAt: occurredAt }].slice(-20)
}
