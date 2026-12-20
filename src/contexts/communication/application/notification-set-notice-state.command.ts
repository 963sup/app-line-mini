import type { NoticeState } from '../domain/notification-inbox-notice-state.vo.ts'
import type { SetNoticeState } from '../ports/outbound/notification-set-notice-state.out-port.ts'

export async function setNoticeState(intent: NoticeState, save: SetNoticeState) {
  return (await save(intent)) ? ({ status: 'ok' } as const) : ({ status: 'not-found' } as const)
}
