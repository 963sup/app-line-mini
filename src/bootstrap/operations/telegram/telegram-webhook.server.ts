import { configuredChatLink } from '../account/account-chat-link.server.ts'
import { privateLinkHandler } from '../../../contexts/governance/adapters/inbound/telegram/telegram-link.server.ts'
import { receiveTelegramWebhook } from '../../../contexts/communication/adapters/inbound/telegram/telegram-webhook.server.ts'
import { telegramResponder } from '../../../contexts/communication/adapters/outbound/messaging/telegram/messaging-telegram-ping.server.ts'
import { readBoundedBody } from '../../../infrastructure/http/request/http-bounded-body.server.ts'
import { serverEnv } from '../../../environments/environment-server.server.ts'
import { claimTelegramUpdate } from '../../../infrastructure/persistence/messaging/messaging-telegram-receipt.server.ts'
import { configuredTelegramSender } from '../../../infrastructure/integrations/telegram/telegram-messaging.server.ts'

/** Wire the private chat commands without starting polling or registering a webhook. */
export function handleTelegramWebhook(request: Request) {
  const sender = configuredTelegramSender(serverEnv('TELEGRAM_BOT_TOKEN'))
  const change = configuredChatLink()
  const claim = sender && ((id: number) => claimTelegramUpdate(sender.botId, id))
  return receiveTelegramWebhook(request, {
    secret: serverEnv('TELEGRAM_WEBHOOK_SECRET'),
    readBoundedBody,
    answerPing: sender && claim && telegramResponder(claim, sender.ping),
    answerLink:
      sender &&
      claim &&
      change &&
      telegramResponder(claim, privateLinkHandler(change, sender.send)),
    answerSettings: sender && claim && telegramResponder(claim, sender.settings),
    answerCallback: sender && claim && telegramResponder(claim, sender.acknowledge),
  })
}
