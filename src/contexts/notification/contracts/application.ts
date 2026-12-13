export { setNoticeState } from '../application/commands/inbox/set-notice-state.ts'
export { readInbox } from '../application/queries/inbox/read-inbox.ts'
export type { NoticeState } from '../domain/inbox/notice-state.ts'
export {
  mayDeliverLineGroupNotification,
  notifyLineGroupOfIssueClosure,
} from '../application/event-handlers/delivery/line-group-issue-closed.ts'
export { eligibleForGroupDelivery } from '../domain/delivery/group-delivery.ts'
export { changeThreadFlags } from '../domain/inbox/thread.ts'

export { markVisibleAnnouncementRead } from '../application/commands/inbox/mark-announcement-read.ts'

export { receiveIssueMention } from '../application/event-handlers/inbox/receive-issue-mention.ts'
export type { IssueMentionDependencies } from '../application/ports/out/inbox/issue-mention.ts'

export { receiveCollaboration } from '../application/event-handlers/inbox/receive-collaboration.ts'
export type { CollaborationDependencies } from '../application/ports/out/inbox/collaboration.ts'
export type { CollaborationFact } from '../domain/inbox/collaboration.ts'
export { changeWatch, legacyWatch } from '../domain/subscription/repository-watch.ts'
export type { WatchChange, ActiveWatch } from '../domain/subscription/repository-watch.ts'

export { manageWatch } from '../application/commands/subscription/manage-watch.ts'

export { advanceSourceReminder, currentDelivery } from '../domain/subscription/source-reminder.ts'
export type {
  ReminderSource,
  SourceReminder,
  SourceReminderTarget,
} from '../domain/subscription/source-reminder.ts'

export { manageSourceReminder } from '../application/commands/subscription/manage-source-reminder.ts'
