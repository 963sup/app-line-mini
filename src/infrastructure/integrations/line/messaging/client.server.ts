import { LineBotClient } from '@line/bot-sdk'
import { lineSimulatorOrigin } from '../config/api-origin.server.ts'
import { messagingChannelAccessToken } from './config.server.ts'

export async function botClient() {
  const origin = lineSimulatorOrigin()
  return LineBotClient.fromChannelAccessToken({
    channelAccessToken: messagingChannelAccessToken(),
    apiBaseURL: origin,
    dataApiBaseURL: origin,
    managerBaseURL: origin,
  })
}

/** 寫入帳戶之前，確認簽章所屬目的地與實際操作的官方帳號一致。 */
export async function verifyBotDestination(destination: string) {
  if ((await (await botClient()).getBotInfo()).userId !== destination)
    throw new Error('LINE webhook 與 Messaging API 的官方帳號不一致')
}

/** 使用本次收件提供的一次性讀取憑證標記已讀。 */
export async function markLineMessageRead(
  client: Awaited<ReturnType<typeof botClient>>,
  token: string,
) {
  await client.markMessagesAsReadByToken({ markAsReadToken: token })
}
