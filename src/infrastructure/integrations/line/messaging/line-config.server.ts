import { requiredEnv } from '../../../../environments/environment-required-env.server.ts'

export function messagingChannelSecret() {
  return requiredEnv('LINE_CHANNEL_SECRET')
}

export function messagingChannelAccessToken() {
  return requiredEnv('LINE_CHANNEL_ACCESS_TOKEN')
}
