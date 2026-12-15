import { channelAccessToken } from '@line/bot-sdk'
import { lineSimulatorOrigin } from '../config/api-origin.server.ts'

export function channelTokenClient() {
  return new channelAccessToken.ChannelAccessTokenClient({ baseURL: lineSimulatorOrigin() })
}
