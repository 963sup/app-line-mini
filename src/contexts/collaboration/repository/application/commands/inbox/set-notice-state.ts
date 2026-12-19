import type { NoticeState } from '../../../domain/inbox/notice-state.ts'
import type { SetNoticeState } from '../../ports/out/inbox/set-notice-state.ts'

export async function setNoticeState(intent: NoticeState, save: SetNoticeState) {
  return (await save(intent)) ? ({ status: 'ok' } as const) : ({ status: 'not-found' } as const)
}
