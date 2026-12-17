import type { Bot } from 'grammy'

/** Send plain text once to a caller-authorized chat. Propagate API failures without blind retries. */
export async function sendTelegramText(bot: Bot, chatId: number | string, text: string) {
  const message = await bot.api.sendMessage(chatId, text)
  return message.message_id
}
