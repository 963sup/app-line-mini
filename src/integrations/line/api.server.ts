import { channelAccessToken, liff, LineBotClient } from '@line/bot-sdk'
import { required } from './config.server.ts'
import { managedNotifications } from './mini-app/notification-sessions.server.ts'
import { platformInbox } from './messaging/delivery/enqueue.server.ts'
import { serviceMessages } from './mini-app/service-message.server.ts'

async function localPlatform() {
  if (typeof __LINE_LOCAL_MOCK__ !== 'undefined' && __LINE_LOCAL_MOCK__) {
    const simulator = await import('../../../mocks/line/simulator/line-api-simulator.ts')
    return simulator.localPlatform()
  }
}

export async function botClient() {
  const local = await localPlatform()
  return LineBotClient.fromChannelAccessToken(
    local?.botConfig ?? { channelAccessToken: required('LINE_CHANNEL_ACCESS_TOKEN') },
  )
}

export async function channelTokenClient() {
  const local = await localPlatform()
  return new channelAccessToken.ChannelAccessTokenClient({ baseURL: local?.baseURL })
}

export async function notifier() {
  const local = await localPlatform()
  const baseURL = local?.baseURL
  const configuredToken = local ? undefined : process.env.LINE_MINI_APP_CHANNEL_ACCESS_TOKEN?.trim()
  const api = serviceMessages(
    configuredToken ||
      (async () => {
        const id = local?.channelId ?? required('LINE_LOGIN_CHANNEL_ID')
        const secret = local?.channelSecret ?? required('LINE_MINI_APP_CHANNEL_SECRET')
        const tokens = new channelAccessToken.ChannelAccessTokenClient({ baseURL })
        return (await tokens.issueStatelessChannelTokenByClientSecret(id, secret)).access_token
      }),
    baseURL,
  )
  return { ...api, ...managedNotifications(api, platformInbox().sessions, baseURL) }
}

export async function liffAdminClient() {
  const local = await localPlatform()
  return new liff.LiffClient({
    baseURL: local?.baseURL,
    channelAccessToken: local?.loginAccessToken ?? required('LINE_LOGIN_CHANNEL_ACCESS_TOKEN'),
  })
}
