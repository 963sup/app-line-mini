import { Bot } from 'grammy'

/** Create an isolated bot client; initialization, polling and dispatch are caller-owned. */
export function createTelegramBot(token: string) {
  return new Bot(token)
}
