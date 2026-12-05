import { HTTPFetchError } from '@line/bot-sdk'

// The MINI App notifier endpoints are not part of @line/bot-sdk.
export type NotificationSession = {
  notificationToken: string
  expiresIn: number
  remainingCount: number
  sessionId: string
}

export function serviceMessages(channelAccessToken: string | (() => Promise<string>), baseURL = 'https://api.line.me') {
  async function post(path: string, body: object): Promise<NotificationSession> {
    const token = typeof channelAccessToken === 'string' ? channelAccessToken : await channelAccessToken()
    const response = await fetch(baseURL + '/message/v3/notifier/' + path, {
      method: 'POST', signal: AbortSignal.timeout(5000), redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new HTTPFetchError(`LINE MINI App notifier HTTP ${response.status}`, {
      status: response.status, statusText: response.statusText, headers: new Headers(), body: '',
    })
    const value = await response.json()
    if (typeof value?.notificationToken !== 'string' || typeof value?.sessionId !== 'string' || !value.sessionId ||
        !Number.isInteger(value.expiresIn) || value.expiresIn < 0 || !Number.isInteger(value.remainingCount) || value.remainingCount < 0 ||
        (value.remainingCount > 0 && value.expiresIn > 0 && !value.notificationToken))
      throw new Error('LINE MINI App notifier 回應格式錯誤')
    return value
  }
  return {
    issueNotificationToken: (liffAccessToken: string) => post('token', { liffAccessToken }),
    sendServiceMessage: (notificationToken: string, templateName: string, params: Record<string, string>) =>
      post('send?target=service', { notificationToken, templateName, params }),
  }
}
