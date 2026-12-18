import type {
  GroupCheckInIntent,
  GroupCheckInResult,
} from '../../../../../contexts/resource/contracts/index.ts'

const replies: Readonly<Record<string, string>> = {
  unauthenticated: '請先登入 MINI App 並完成 LINE 身分連結。',
  ambiguous: '有多個可用的儲存庫，請在指令後加上儲存庫 ID。',
  conflict: '目前的活動狀態無法完成此操作，請到 MINI App 確認。',
  'location-required': '此儲存庫需要定位，請在 MINI App 打卡。',
}

export function lineGroupReply(intent: GroupCheckInIntent, result: GroupCheckInResult) {
  if (
    (intent.action === 'break' || intent.action === 'movement') &&
    (result.status === 'started' || result.status === 'ended')
  ) {
    return {
      type: 'text',
      text:
        (result.status === 'started' ? '已開始' : '已結束') +
        (intent.action === 'break' ? '休息。' : '移動。'),
    } as const
  }
  const text =
    result.status === 'ok'
      ? intent.action === 'check-in'
        ? '簽到成功。'
        : '簽退成功。'
      : (replies[result.status] ?? '此群組無法執行這項操作。')
  return { type: 'text', text } as const
}
