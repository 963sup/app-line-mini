import { principalForTelegramChat } from '../account/account-chat-link.server.ts'
import { serverEnv } from '../../../environments/environment-server.server.ts'
import { configuredMiniAppVerifier } from '../../../infrastructure/integrations/telegram/telegram-mini-app.server.ts'

/** Bind the current bot verifier and chat link lookup for a single request. */
export function telegramIdentity() {
  return {
    linked: async (bot: string, chat: string) => Boolean(await principalForTelegramChat(bot, chat)),
    verify: configuredMiniAppVerifier(serverEnv('TELEGRAM_BOT_TOKEN')),
  }
}
