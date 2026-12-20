import { LineBotClient } from '@line/bot-sdk'
import { lineSimulatorOrigin } from '../config/line-api-origin.server.ts'
import { messagingChannelAccessToken } from './line-config.server.ts'

export function botClient() {
  return Promise.try(() => {
    const origin = lineSimulatorOrigin()
    return LineBotClient.fromChannelAccessToken({
      channelAccessToken: messagingChannelAccessToken(),
      apiBaseURL: origin,
      dataApiBaseURL: origin,
      managerBaseURL: origin,
    })
  })
}
