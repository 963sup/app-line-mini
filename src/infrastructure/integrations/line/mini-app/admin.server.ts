import { liff } from '@line/bot-sdk'
import { lineSimulatorOrigin } from '../config/api-origin.server.ts'
import { loginChannelAccessToken } from '../login/config.server.ts'

export function liffAdminClient() {
  return new liff.LiffClient({
    channelAccessToken: loginChannelAccessToken(),
    baseURL: lineSimulatorOrigin(),
  })
}
