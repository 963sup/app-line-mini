import type { messagingApi } from '@line/bot-sdk'

export function confirmationReply(
  message: messagingApi.Message,
  data: string,
): messagingApi.Message {
  return {
    ...message,
    quickReply: { items: [{ type: 'action', action: { type: 'postback', label: '確認', data } }] },
  }
}
