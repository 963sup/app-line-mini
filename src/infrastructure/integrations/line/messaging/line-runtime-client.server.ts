import { HTTPFetchError } from '@line/bot-sdk'
import type { messagingApi } from '@line/bot-sdk'
import { lineApiOrigin } from '../config/line-api-origin.server.ts'
import { messagingChannelAccessToken } from './line-config.server.ts'
import {
  discardUpstreamBody,
  upstreamResponse,
} from '../../../http/request/http-upstream.server.ts'
import { readBoundedBody } from '../../../http/request/http-bounded-body.server.ts'

/** Only the runtime's actual Messaging API capabilities. SDK clients remain structurally usable
 * in tests. Delivery consumes platform acceptance, not sent-message metadata.
 */
export interface RuntimeMessagingClient {
  isMember?: (groupId: string, id: string) => Promise<boolean>
  pushMessage: (request: messagingApi.PushMessageRequest, key: string) => Promise<unknown>
  multicast: (request: messagingApi.MulticastRequest, key: string) => Promise<unknown>
  narrowcast: (request: messagingApi.NarrowcastRequest, key: string) => Promise<unknown>
  broadcast: (request: messagingApi.BroadcastRequest, key: string) => Promise<unknown>
  replyMessage: (request: messagingApi.ReplyMessageRequest) => Promise<unknown>
  markMessagesAsReadByToken: (
    request: messagingApi.MarkMessagesAsReadByTokenRequest,
  ) => Promise<unknown>
  getProfile: (userId: string) => Promise<{ userId: string; displayName: string }>
  getBotInfo: (timeout?: number) => Promise<{ userId: string; basicId?: string }>
}

type Send = 'push' | 'multicast' | 'narrowcast' | 'broadcast'

/** Native SDK 11.4.0 has no public AbortSignal/custom fetch configuration. Use the shared
 * transport for latency-bounded runtime operations, without changing administrative SDKs.
 */
export function runtimeMessagingClient(): RuntimeMessagingClient {
  const origin = lineApiOrigin()
  const credential = messagingChannelAccessToken()

  async function request(path: string, init: RequestInit, timeout: number) {
    const headers = new Headers(init.headers)
    headers.set('authorization', 'Bearer ' + credential)
    const response = await upstreamResponse(origin + path, { ...init, headers }, timeout)
    if (!response.ok) {
      // The existing SDK status classifier is also used by injected SDK clients.
      // Retain only necessary platform evidence, never provider error body or arbitrary headers.
      const evidence = new Headers()
      for (const name of ['x-line-accepted-request-id', 'x-line-request-id']) {
        const value = response.headers.get(name)
        if (value) evidence.set(name, value)
      }
      await discardUpstreamBody(response)
      throw new HTTPFetchError('LINE HTTP ' + response.status, {
        status: response.status,
        statusText: '',
        headers: evidence,
        body: '',
      })
    }
    return response
  }

  async function post(path: string, payload: object, timeout: number, retryKey?: string) {
    const headers = new Headers({ 'content-type': 'application/json' })
    if (retryKey !== undefined) headers.set('x-line-retry-key', retryKey)
    const response = await request(
      path,
      { method: 'POST', headers, body: JSON.stringify(payload) },
      timeout,
    )
    // LINE declares 2xx acceptance; these consumers need no response payload. A malformed
    // or stalled success body must not turn accepted delivery into an unconfirmed attempt.
    await discardUpstreamBody(response)
  }

  function send(method: Send, payload: object, key: string) {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
      throw Error('LINE 訊息派送需要固定 UUID retry key')
    return post('/v2/bot/message/' + method, payload, 15_000, key)
  }

  return {
    pushMessage: (payload, key) => send('push', payload, key),
    multicast: (payload, key) => send('multicast', payload, key),
    narrowcast: (payload, key) => send('narrowcast', payload, key),
    broadcast: (payload, key) => send('broadcast', payload, key),
    replyMessage: (payload) => post('/v2/bot/message/reply', payload, 5000),
    markMessagesAsReadByToken: (payload) => post('/v2/bot/chat/markAsRead', payload, 5000),
    async isMember(groupId, id) {
      try {
        const response = await request(
          '/v2/bot/group/' + encodeURIComponent(groupId) + '/member/' + encodeURIComponent(id),
          {},
          5000,
        )
        const bytes = await readBoundedBody(response, 65536)
        if (!bytes) return false
        const value: unknown = JSON.parse(bytes.toString('utf8'))
        return !!value && typeof value === 'object' && 'userId' in value && value.userId === id
      } catch {
        return false
      }
    },
    async getProfile(userId) {
      const response = await request('/v2/bot/profile/' + encodeURIComponent(userId), {}, 5000)
      const bytes = await readBoundedBody(response, 64 * 1024)
      if (!bytes) throw Error('LINE 個人資料回應超出限制')
      const value: unknown = JSON.parse(bytes.toString('utf8'))
      if (
        !value ||
        typeof value !== 'object' ||
        !('userId' in value) ||
        value.userId !== userId ||
        !('displayName' in value) ||
        typeof value.displayName !== 'string'
      )
        throw Error('LINE 個人資料回應格式錯誤')
      return { userId, displayName: value.displayName }
    },
    async getBotInfo(timeout = 5000) {
      const response = await request('/v2/bot/info', {}, timeout)
      const bytes = await readBoundedBody(response, 64 * 1024)
      if (!bytes) throw Error('LINE 官方帳號回應超出限制')
      const value: unknown = JSON.parse(bytes.toString('utf8'))
      if (
        !value ||
        typeof value !== 'object' ||
        !('userId' in value) ||
        typeof value.userId !== 'string' ||
        !value.userId
      )
        throw Error('LINE 官方帳號回應格式錯誤')
      return {
        userId: value.userId,
        ...('basicId' in value && typeof value.basicId === 'string' && { basicId: value.basicId }),
      }
    },
  }
}

/** Verify the signed destination against the actual Messaging channel before source writes. */
export async function verifyRuntimeBotDestination(destination: string) {
  if ((await runtimeMessagingClient().getBotInfo()).userId !== destination)
    throw Error('LINE webhook 與 Messaging API 的官方帳號不一致')
}

/** A read acknowledgement is best effort and independent of business completion. */
export async function acknowledgeRead(
  client: () => RuntimeMessagingClient,
  token: string,
  eventId: string,
) {
  try {
    await client().markMessagesAsReadByToken({ markAsReadToken: token })
  } catch (error) {
    console.warn(
      'LINE mark as read failed',
      eventId,
      error instanceof Error ? error.name : typeof error,
    )
  }
}

/** Never let unavailable bot metadata turn a valid registration prompt into a login failure. */
export async function registrationChatId() {
  try {
    // Only the optional deep link has a short budget. Destination verification keeps its full timeout.
    const { basicId } = await runtimeMessagingClient().getBotInfo(1200)
    if (basicId && /^@[A-Za-z0-9._-]{1,32}$/.test(basicId)) return basicId
  } catch {
    return
  }
}

/** Read only the verified user's display label; unavailable metadata never creates an account. */
export async function registrationProfileName(subject: string) {
  try {
    return (await runtimeMessagingClient().getProfile(subject)).displayName
  } catch (error) {
    console.warn(
      'LINE registration profile unavailable',
      error instanceof HTTPFetchError
        ? error.status
        : error instanceof Error
          ? error.name
          : 'unknown',
    )
    return
  }
}
