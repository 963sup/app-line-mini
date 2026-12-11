type DiscussionState = {
  version: number
  closed: boolean
  question: boolean
  answerId: string | null
}

export type DiscussionChange =
  | { action: 'close' | 'reopen' | 'clear-answer'; version: number }
  | { action: 'answer'; version: number; commentId: string }

export function initialDiscussionState(format: 'open' | 'question'): DiscussionState {
  return { version: 1, closed: false, question: format === 'question', answerId: null }
}

export function changeDiscussion(current: DiscussionState, command: DiscussionChange) {
  if (current.version !== command.version) return undefined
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

/** 採納答案須由原有管理操作解除後才能改寫，避免暗中變更已採納內容。 */
export function changeDiscussionComment(
  discussion: DiscussionState,
  current: { authorId?: string; version?: number; deleted?: boolean },
  actorId: string,
  command: DiscussionCommentChange,
) {
  const version = current.version ?? 1
  if (
    discussion.closed ||
    discussion.answerId === command.commentId ||
    current.authorId !== actorId ||
    current.deleted ||
    version !== command.expectedVersion
  )
    return undefined
  const body = command.action === 'edit-comment' ? command.body.trim() : ''
  if (command.action === 'edit-comment' && (!body || body.length > 8192)) return undefined
  return {
    version: version + 1,
    body,
    ...(command.action === 'delete-comment' ? { deleted: true as const } : {}),
  }
}
