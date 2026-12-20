import type { ChatEntry } from '../events/line-events.protocol.ts'

export function notificationSettings(): ChatEntry {
  return {
    inlineReply: true,
    conversations: ['user'],
    text: '通知設定',
    publicReply: {
      type: 'flex',
      altText: '本人打卡通知設定。可選 LINE、已綁定的 Telegram，或關閉通知。',
      contents: {
        type: 'bubble',
        body: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          contents: [
            { type: 'text', text: '本人打卡通知', weight: 'bold', size: 'lg' },
            {
              type: 'text',
              text: '只送到一個私聊。綁定 Telegram 後，仍須選擇接收方式。',
              wrap: true,
              size: 'sm',
            },
            ...[
              ['使用 LINE', '開啟本人通知'],
              ['綁定 Telegram', '綁定 Telegram'],
              ['使用 Telegram', '改用 Telegram 本人通知'],
              ['關閉通知', '關閉本人通知'],
              ['解除 Telegram', '解除 Telegram'],
            ].map(([label, text]) => ({
              type: 'button' as const,
              height: 'sm' as const,
              action: { type: 'message' as const, label, text },
            })),
          ],
        },
      },
    },
  }
}
