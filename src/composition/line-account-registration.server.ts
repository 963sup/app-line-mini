import type { ChatRegistration } from '../integrations/line/messaging/events/registrations.ts'
import { botClient } from '../integrations/line/api.server.ts'
import { registerVerifiedLineIdentity } from '../integrations/firebase/admin/identity.server.ts'

export function lineAccountRegistration(preview: boolean): ChatRegistration[] {
  return [
    {
      productionEnabled: true,
      entry: () => ({
        inlineReply: true,
        text: '註冊',
        postback: 'account.register',
        conversations: ['user'],
        publicReply: '確認建立平台帳號？',
        async privatePostback(subject, context) {
          if (!/^U[0-9a-f]{32}$/i.test(subject)) return '請從 MINI App 註冊'
          if (!preview && (await (await botClient()).getBotInfo()).userId !== context.destination)
            throw new Error('LINE webhook 與 Messaging API 的官方帳號不一致')
          const channelId =
            typeof __LINE_LOCAL_MOCK__ !== 'undefined' && __LINE_LOCAL_MOCK__
              ? (await import('../../mocks/line/authentication/verify-mock.ts')).mockChannelId
              : process.env.LINE_LOGIN_CHANNEL_ID?.trim()
          if (!channelId) throw new Error('缺少 LINE_LOGIN_CHANNEL_ID')
          await registerVerifiedLineIdentity(channelId, subject)
          return '平台帳號已建立，可以開啟 MINI App。'
        },
      }),
    },
  ]
}
