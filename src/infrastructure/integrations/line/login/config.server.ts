import { lineEntries } from '../../../../environments/line.ts'
import { requiredEnv } from '../../../../environments/required-env.server.ts'

export function loginChannelId() {
  return lineEntries.full.channelId
}

export function loginChannelAccessToken() {
  return requiredEnv('LINE_LOGIN_CHANNEL_ACCESS_TOKEN')
}
