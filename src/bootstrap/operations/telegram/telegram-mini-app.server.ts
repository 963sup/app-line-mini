import { principalForTelegramChat } from '../account/account-chat-link.server.ts'
import { receiveMiniAppIdentity } from '../../../contexts/governance/adapters/inbound/telegram/telegram-mini-app.server.ts'
import { serverEnv } from '../../../environments/environment-server.server.ts'
import { readBoundedBody } from '../../../infrastructure/http/request/http-bounded-body.server.ts'
import { configuredMiniAppVerifier } from '../../../infrastructure/integrations/telegram/telegram-mini-app.server.ts'

export function handleTelegramIdentity(request: Request) {
  return receiveMiniAppIdentity(request, {
    read: readBoundedBody,
    linked: async (bot, chat) => Boolean(await principalForTelegramChat(bot, chat)),
    verify: configuredMiniAppVerifier(serverEnv('TELEGRAM_BOT_TOKEN')),
  })
}
