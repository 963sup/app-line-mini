export type { ReadInbox } from '../application/ports/out/inbox/read-inbox.ts'
export type { SetNoticeState } from '../application/ports/out/inbox/set-notice-state.ts'
export type { ThreadAssignment, ThreadState } from '../domain/inbox/thread.ts'
export { applyAssignment } from '../domain/inbox/thread.ts'

export { changeThreadFlags } from '../domain/inbox/thread.ts'

export type { IssueMentionFact } from '../application/ports/out/inbox/issue-mention.ts'
