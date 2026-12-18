import { createTelegramBot, telegramToken } from './bot.server.ts'
import type { Bot } from 'grammy'

/** Send plain text once to a caller-authorized chat. Propagate API failures without blind retries. */
export async function sendTelegramText(bot: Bot, chatId: number | string, text: string) {
  const message = await bot.api.sendMessage(chatId, text)
  return message.message_id
}

/** Validate configuration up front, but defer all SDK work until after a receipt is claimed. */
export function configuredTelegramSender(value: string | undefined) {
  const token = telegramToken(value)
  if (!token) return undefined
  return {
    ping: (chatId: number) => sendPingButton(createTelegramBot(token), chatId),
    settings: (queryId: string) =>
      createTelegramBot(token).api.answerCallbackQuery(queryId, {
        text: '在本人 LINE 私聊輸入「通知設定」，可綁定、切換或關閉打卡通知。若要解除 Telegram 綁定，請在此輸入 /stop。',
        show_alert: true,
      }),
    acknowledge: (queryId: string) => acknowledgePing(createTelegramBot(token), queryId),
    botId: token.split(':')[0],
    send: (chatId: number | string, text: string) =>
      sendTelegramText(createTelegramBot(token), chatId, text),
  }
}

export function sendPingButton(bot: Bot, chatId: number) {
  return bot.api.sendMessage(chatId, 'pong', {
    reply_markup: {
      inline_keyboard: [
        [
          { text: 'Ping', callback_data: 'ping:v1' },
          { text: '通知設定', callback_data: 'settings:v1' },
        ],
      ],
    },
  })
}
export function acknowledgePing(bot: Bot, queryId: string) {
  return bot.api.answerCallbackQuery(queryId, { text: 'pong' })
}
