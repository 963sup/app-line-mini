import type { NoticeState } from '../domain/notification-inbox-notice-state.model.ts'

export type SetNoticeState = (intent: NoticeState) => Promise<boolean>
