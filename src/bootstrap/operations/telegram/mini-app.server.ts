import { principalForTelegramChat } from '../account/chat-link.server.ts'
import { receiveMiniAppIdentity } from '../../../adapters/in/telegram/mini-app.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { readBoundedBody } from '../../../infrastructure/http/request/bounded-body.server.ts'
import { telegram } from '../../../infrastructure/index.server.ts'

export function handleTelegramIdentity(request: Request) {
  return receiveMiniAppIdentity(request, {
    read: readBoundedBody,
    linked: async (bot, chat) => Boolean(await principalForTelegramChat(bot, chat)),
    verify: telegram.configuredMiniAppVerifier(serverEnv('TELEGRAM_BOT_TOKEN')),
  })
}
