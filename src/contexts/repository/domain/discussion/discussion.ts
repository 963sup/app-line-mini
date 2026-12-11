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
