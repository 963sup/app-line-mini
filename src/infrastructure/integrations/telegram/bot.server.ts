import { Bot } from 'grammy'

/** Create an isolated bot client; initialization, polling and dispatch are caller-owned. */
export function createTelegramBot(token: string) {
  return new Bot(token)
}

export function telegramToken(value: string | undefined) {
  const token = value?.trim()
  return token && /^[1-9]\d*:[A-Za-z0-9_-]+$/.test(token) ? token : undefined
}
