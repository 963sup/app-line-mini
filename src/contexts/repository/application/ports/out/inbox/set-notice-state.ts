import type { NoticeState } from '../../../../domain/inbox/notice-state.ts'

export type SetNoticeState = (intent: NoticeState) => Promise<boolean>
