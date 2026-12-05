import type { NoticeState, SetNoticeState } from '../ports/out/set-notice-state.ts'
export async function execute(intent: NoticeState, save: SetNoticeState) {
  return (await save(intent)) ? ({ status: 'ok' } as const) : ({ status: 'not-found' } as const)
}
