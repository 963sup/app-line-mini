import { serverEnv } from '../../../environments/server.server.ts'
import { firebaseAdmin, telegram } from '../../../infrastructure/index.server.ts'

/** Wire the optional private-chat health check without starting polling or registering a webhook. */
export function handleTelegramWebhook(request: Request) {
  const token = serverEnv('TELEGRAM_BOT_TOKEN')?.trim()
  if (!token || !/^[1-9]\d*:[A-Za-z0-9_-]+$/.test(token)) return new Response(null, { status: 503 })
  const botId = token.split(':')[0]
  return telegram.receiveTelegramWebhook(request, {
    secret: serverEnv('TELEGRAM_WEBHOOK_SECRET'),
    claim: (id) => firebaseAdmin.claimTelegramUpdate(botId, id),
    reply: async (chatId) => {
      await telegram.sendTelegramText(telegram.createTelegramBot(token), chatId, 'pong')
    },
  })
}
