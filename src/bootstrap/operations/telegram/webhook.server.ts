import { receiveTelegramWebhook } from '../../../adapters/in/telegram/webhook.server.ts'
import { telegramPingResponder } from '../../../adapters/out/integrations/telegram-ping.server.ts'
import { readBoundedBody } from '../../../infrastructure/http/request/bounded-body.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { firebaseAdmin, telegram } from '../../../infrastructure/index.server.ts'

/** Wire the optional private-chat health check without starting polling or registering a webhook. */
export function handleTelegramWebhook(request: Request) {
  const token = serverEnv('TELEGRAM_BOT_TOKEN')?.trim()
  if (!token || !/^[1-9]\d*:[A-Za-z0-9_-]+$/.test(token)) return new Response(null, { status: 503 })
  const botId = token.split(':')[0]
  return receiveTelegramWebhook(request, {
    secret: serverEnv('TELEGRAM_WEBHOOK_SECRET'),
    readBoundedBody,
    answerPing: telegramPingResponder(
      (id) => firebaseAdmin.claimTelegramUpdate(botId, id),
      (chatId, text) => telegram.sendTelegramText(telegram.createTelegramBot(token), chatId, text),
    ),
  })
}
