import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { lineIdentity } from '../account/line-identity.server.ts'

export function lineAccountRegistration(): ChatEntry[] {
  return [
    {
      inlineReply: true,
      text: '註冊',
      postback: 'account.register',
      conversations: ['user'],
      publicReply: '確認建立平台帳號？',
      async replyBeforeConfirmation(subject) {
        if (!/^U[0-9a-f]{32}$/i.test(subject)) return '請從 MINI App 註冊'
        const channelId = loginChannelId()
        if (await lineIdentity.uidForRegisteredLineUser(channelId, subject))
          return '你已經註冊，可以開啟 MINI App。'
      },
      async privatePostback(subject, context) {
        if (!/^U[0-9a-f]{32}$/i.test(subject)) return '請從 MINI App 註冊'
        await verifyRuntimeBotDestination(context.destination)
        const channelId = loginChannelId()
        await lineIdentity.registerVerifiedLineIdentity(channelId, subject)
        return '你的帳號已註冊，可以開啟 MINI App。'
      },
    },
  ]
}
