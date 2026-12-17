import { createTelegramBot } from './bot.server.ts'
import type { Bot } from 'grammy'

/** Send plain text once to a caller-authorized chat. Propagate API failures without blind retries. */
export async function sendTelegramText(bot: Bot, chatId: number | string, text: string) {
  const message = await bot.api.sendMessage(chatId, text)
  return message.message_id
}

/** Validate configuration up front, but defer all SDK work until after a receipt is claimed. */
export function configuredTelegramSender(value: string | undefined) {
  const token = value?.trim()
  if (!token || !/^[1-9]\d*:[A-Za-z0-9_-]+$/.test(token)) return undefined
  return {
    botId: token.split(':')[0],
    send: (chatId: number, text: string) =>
      sendTelegramText(createTelegramBot(token), chatId, text),
  }
}
