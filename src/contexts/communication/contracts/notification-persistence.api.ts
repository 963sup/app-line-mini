export { reminderTargetParts } from '../domain/notification-reminder-source-reminder.model.ts'
export type {
  SourceReminder,
  SourceReminderTarget,
} from '../domain/notification-reminder-source-reminder.model.ts'
export type { ReadInbox } from './notification-public.api.ts'
export type { SetNoticeState } from '../application/notification-set-notice-state.out-port.ts'
export type { ThreadAssignment, ThreadState } from '../domain/notification-inbox-thread.model.ts'
export { changeThreadFlags } from '../domain/notification-inbox-thread.model.ts'

export type { CollaborationFact } from '../domain/notification-inbox-collaboration.model.ts'
export type { CandidatePage } from '../application/notification-collaboration.out-port.ts'
export {
  watchesActivity,
  watchKinds,
} from '../domain/notification-subscription-repository-watch.model.ts'
export type { ActiveWatch } from '../domain/notification-subscription-repository-watch.model.ts'
export {
  privatePreferenceChange,
  selectedActivityDestination,
  type PrivateDestination,
} from '../domain/notification-subscription-private-delivery.model.ts'
