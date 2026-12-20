import { participationUrl } from '../../mini-app/line-url.protocol.ts'
import type {
  GroupCheckInIntent,
  GroupCheckInResult,
} from '../../../../../contexts/operations/contracts/workforce-public.api.ts'

const replies: Readonly<Record<string, string>> = {
  unauthenticated: '請先登入 MINI App 並完成 LINE 身分連結。',
  ambiguous: '有多個可用的儲存庫，請在指令後加上儲存庫 ID。',
  conflict: '目前的活動狀態無法完成此操作，請到 MINI App 確認。',
  'location-required': '此儲存庫需要定位，請在 MINI App 打卡。',
}

export function lineGroupReply(intent: GroupCheckInIntent, result: GroupCheckInResult) {
  if (result.status === 'open-app' && intent.action !== 'break') {
    const text =
      intent.action === 'cancel-movement'
        ? '請開啟 MINI App 確認取消本人移動，原簽退紀錄會保留。'
        : intent.action === 'movement'
          ? '請選擇目的地並定位簽退出發地，抵達後再定位簽到。'
          : intent.action === 'check-in'
            ? '請開啟 MINI App 定位簽到。'
            : '請開啟 MINI App 定位簽退。'
    const target = intent.target ? '&repositoryId=' + encodeURIComponent(intent.target) : ''
    return { type: 'text', text: text + '\n' + participationUrl(intent.action) + target } as const
  }
  if (intent.action === 'break' && (result.status === 'started' || result.status === 'ended'))
    return {
      type: 'text',
      text: result.status === 'started' ? '已開始休息。' : '已結束休息。',
    } as const
  return { type: 'text', text: replies[result.status] ?? '此群組無法執行這項操作。' } as const
}
