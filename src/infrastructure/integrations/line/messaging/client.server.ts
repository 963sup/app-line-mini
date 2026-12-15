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
