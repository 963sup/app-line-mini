import type { NoticeState } from '../../domain/notification-inbox-notice-state.vo.ts'

export type SetNoticeState = (intent: NoticeState) => Promise<boolean>
