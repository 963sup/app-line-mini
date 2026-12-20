export { reminderTargetParts } from '../domain/notification-reminder-source-reminder.entity.ts'
export type {
  SourceReminder,
  SourceReminderTarget,
} from '../domain/notification-reminder-source-reminder.entity.ts'
export type { ReadInbox } from './notification-public.api.ts'
export type { SetNoticeState } from '../ports/outbound/notification-set-notice-state.out-port.ts'
export type {
  ThreadAssignment,
  ThreadState,
} from '../domain/notification-inbox-thread.aggregate.ts'
export { changeThreadFlags } from '../domain/notification-inbox-thread.aggregate.ts'

export type { CollaborationFact } from '../domain/notification-inbox-collaboration.service.ts'
export type { CandidatePage } from '../ports/outbound/notification-collaboration.out-port.ts'
export {
  watchesActivity,
  watchKinds,
} from '../domain/notification-subscription-repository-watch.aggregate.ts'
export type { ActiveWatch } from '../domain/notification-subscription-repository-watch.aggregate.ts'
export {
  privatePreferenceChange,
  selectedActivityDestination,
  type PrivateDestination,
} from '../domain/notification-subscription-private-delivery.policy.ts'
