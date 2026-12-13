export type { ReadInbox } from '../application/ports/out/inbox/read-inbox.ts'
export type { SetNoticeState } from '../application/ports/out/inbox/set-notice-state.ts'
export type { ThreadAssignment, ThreadState } from '../domain/inbox/thread.ts'
export { applyAssignment } from '../domain/inbox/thread.ts'

export { changeThreadFlags } from '../domain/inbox/thread.ts'

export type { IssueMentionFact } from '../application/ports/out/inbox/issue-mention.ts'

export type { CollaborationFact } from '../domain/inbox/collaboration.ts'
export type { CandidatePage } from '../application/ports/out/inbox/collaboration.ts'
export {
  legacyWatch,
  watchesActivity,
  watchKinds,
} from '../domain/subscription/repository-watch.ts'
export type {
  ActiveWatch,
  WatchPolicy,
  WatchKind,
} from '../domain/subscription/repository-watch.ts'

export { reminderTargetParts } from '../domain/subscription/source-reminder.ts'
export type {
  SourceReminder,
  SourceReminderTarget,
} from '../domain/subscription/source-reminder.ts'
