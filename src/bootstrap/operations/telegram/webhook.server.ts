import { receiveTelegramWebhook } from '../../../adapters/in/telegram/webhook.server.ts'
import { telegramPingResponder } from '../../../adapters/out/integrations/telegram-ping.server.ts'
import { readBoundedBody } from '../../../infrastructure/http/request/bounded-body.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { firebaseAdmin, telegram } from '../../../infrastructure/index.server.ts'

/** Wire the optional private-chat health check without starting polling or registering a webhook. */
export function handleTelegramWebhook(request: Request) {
  const sender = telegram.configuredTelegramSender(serverEnv('TELEGRAM_BOT_TOKEN'))
  return receiveTelegramWebhook(request, {
    secret: serverEnv('TELEGRAM_WEBHOOK_SECRET'),
    readBoundedBody,
    answerPing:
      sender &&
      telegramPingResponder(
        (id) => firebaseAdmin.claimTelegramUpdate(sender.botId, id),
        sender.send,
      ),
  })
}
