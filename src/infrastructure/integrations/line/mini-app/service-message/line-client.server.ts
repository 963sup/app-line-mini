import { upstream } from '../../../../http/request/http-upstream.server.ts'
import { lineApiOrigin } from '../../config/line-api-origin.server.ts'
// The MINI App notifier endpoints are not part of @line/bot-sdk.
export type NotificationSession = {
  notificationToken: string
  expiresIn: number
  remainingCount: number
  sessionId: string
}

export function serviceMessages(channelAccessToken: string | (() => Promise<string>)) {
  async function post(path: string, body: object): Promise<NotificationSession> {
    const token =
      typeof channelAccessToken === 'string' ? channelAccessToken : await channelAccessToken()
    const response = await upstream(
      lineApiOrigin() + '/message/v3/notifier/' + path,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      undefined,
      5000,
    )
    const value = await response.json()
    if (
      typeof value?.notificationToken !== 'string' ||
      typeof value?.sessionId !== 'string' ||
      !value.sessionId ||
      !Number.isSafeInteger(value.expiresIn) ||
      value.expiresIn < 0 ||
      !Number.isSafeInteger(Date.now() + value.expiresIn * 1000) ||
      !Number.isSafeInteger(value.remainingCount) ||
      value.remainingCount < 0 ||
      (value.remainingCount > 0 && value.expiresIn > 0 && !value.notificationToken)
    )
      throw new Error('LINE MINI App notifier 回應格式錯誤')
    return value
  }
  return {
    issueNotificationToken: (liffAccessToken: string) => post('token', { liffAccessToken }),
    sendServiceMessage: (
      notificationToken: string,
      templateName: string,
      params: Record<string, string>,
    ) => post('send?target=service', { notificationToken, templateName, params }),
  }
}
