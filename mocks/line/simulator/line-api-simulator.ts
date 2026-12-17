import { guestMode } from '../guest-mode.ts'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { liffAppSimulator } from './liff-apps.ts'
import { channelTokenSimulator } from './channel-tokens.ts'
import { audienceSimulator } from './audience.ts'
import { richMenuSimulator } from './rich-menu.ts'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { json, text } from 'node:stream/consumers'
import {
  workspaceLogins as demoLogins,
  mockIdentities,
  scopedMockIdentity,
  workspaceGuest,
} from '../../config/mock-values.ts'
import {
  botToken,
  content,
  groupId,
  liffAdminToken,
  messageId,
  readToken,
  roomId,
  templateName,
  userId,
} from '../../fixtures/line-api-fixtures.ts'

const workspaceLogins = guestMode(process.env.VITE_MOCK_WORKSPACE)
  ? [workspaceGuest]
  : process.env.VITE_MOCK_WORKSPACE === '1'
    ? demoLogins
    : mockIdentities

// Decoding only selects a candidate. Only exact fixture bytes for this client are accepted.
function verifiedClaims(token: string | null, clientId: string | null) {
  if (!token) return
  const payload = token.split('.')[1]
  if (!payload) return
  let sub: unknown
  try {
    sub = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).sub
  } catch {
    return
  }
  if (typeof sub !== 'string') return
  const identity = workspaceLogins.find((user) => user.subject === sub) ?? scopedMockIdentity(sub)
  if (identity?.token === token && identity.claims.aud === clientId) return identity.claims
}

// Resolve the same synthetic access tokens for UserInfo and service notifications.
function accessIdentity(token: unknown) {
  if (typeof token !== 'string') return
  const prefix = 'local-test-'
  return token.startsWith(prefix)
    ? scopedMockIdentity(token.slice(prefix.length))
    : workspaceLogins.find((user) => user.accessToken === token)
}

type Receipt = {
  requestId: string
  expiresAt: number
  sentMessages?: Array<{ id: string; quoteToken?: string }>
}

// LINE accepts hexadecimal UUIDs without restricting the generator to v4.
function validRetryKey(key: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)
}

export async function startPlatform(
  keepAlive = false,
  onAcceptedPush?: (to: string, messages: Array<unknown>, key: string) => void,
  onAcceptedReply?: (token: string, messages: Array<unknown>) => void,
) {
  const interrupted = new Set<string>()
  const accepted = new Map<string, Receipt>()
  const replies = new Set<string>()
  const sessions = new Map<string, { sessionId: string; remainingCount: number }>()
  const tokens = channelTokenSimulator()
  const liffApps = liffAppSimulator()
  const audience = audienceSimulator()
  const richMenu = richMenuSimulator()
  const profile = { userId, displayName: 'Local developer' }
  const lookups = new Map<string, object>([
    ['/v2/bot/insight/followers', { status: 'ready', followers: 1, targetedReaches: 1, blocks: 0 }],
    ['/v2/bot/insight/demographic', { available: false }],
    ['/v2/bot/followers/ids', { userIds: [userId] }],
    ['/v2/bot/group/' + groupId + '/summary', { groupId, groupName: 'Fixture group' }],
    ['/v2/bot/message/' + messageId + '/content/transcoding', { status: 'succeeded' }],
  ])
  for (const user of workspaceLogins)
    lookups.set('/v2/bot/profile/' + user.subject, { userId: user.subject, displayName: user.name })
  for (const chat of ['group/' + groupId, 'room/' + roomId]) {
    lookups.set('/v2/bot/' + chat + '/member/' + userId, profile)
    lookups.set('/v2/bot/' + chat + '/members/ids', { memberIds: [userId] })
    lookups.set('/v2/bot/' + chat + '/members/count', { count: 1 })
  }
  let webhookEndpoint = 'https://example.test/webhook'
  const narrowcasts = new Map<string, string>()
  let usage = 0
  const aggregationUnits = new Set<string>()
  const sent = new Set<string>()
  const deliveries: Record<string, number> = {}
  const server = createServer(async (request, response) => {
    function send(status: number, body: unknown) {
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    }
    const path = request.url ?? ''
    const notifier = path.startsWith('/message/v3/notifier/')
    try {
      if (path === '/oauth2/v2.1/verify' && request.method === 'POST') {
        const body = new URLSearchParams(await text(request))
        const claims = verifiedClaims(body.get('id_token'), body.get('client_id'))
        if (!claims) return send(400, { error: 'invalid_request' })
        // Synthetic tokens are stable across runs. Freshness is simulated at verification.
        return send(200, { ...claims, exp: Math.floor(Date.now() / 1000) + 300 })
      }
      if (path === '/oauth2/v2.1/userinfo' && request.method === 'GET') {
        const authorization = request.headers.authorization ?? ''
        const identity = authorization.startsWith('Bearer ')
          ? accessIdentity(authorization.slice(7))
          : undefined
        return identity ? send(200, { sub: identity.subject }) : send(401, {})
      }
      if (path.startsWith('/oauth2/') || path.startsWith('/v2/oauth/')) {
        await tokens.handle(request, response)
        return
      }
      const liffAdmin = path.startsWith('/liff/v1/apps')
      const authorized = notifier
        ? tokens.authorized(request.headers.authorization)
        : request.headers.authorization === 'Bearer ' + (liffAdmin ? liffAdminToken : botToken)
      if (!authorized) return send(401, { message: 'Unauthorized' })
      if (liffAdmin) {
        await liffApps(request, response)
        return
      }
      if (path.startsWith('/v2/bot/audienceGroup/')) {
        await audience(request, response)
        return
      }
      if (path.startsWith('/v2/bot/richmenu') || /^\/v2\/bot\/user\/[^/]+\/richmenu/.test(path)) {
        await richMenu(request, response)
        return
      }
      if (path === '/v2/bot/channel/webhook/endpoint' && request.method === 'PUT') {
        const body = (await json(request)) as { endpoint?: string }
        if (!body.endpoint?.startsWith('https://')) return send(400, {})
        webhookEndpoint = body.endpoint
        return send(200, {})
      }
      if (request.method === 'GET') {
        const url = new URL(path, 'http://localhost')
        if (url.pathname === '/v2/bot/channel/webhook/endpoint')
          return send(200, { active: true, endpoint: webhookEndpoint })
        if (url.pathname === '/v2/bot/message/progress/narrowcast') {
          const acceptedTime = narrowcasts.get(url.searchParams.get('requestId') ?? '')
          return acceptedTime
            ? send(200, { acceptedTime, completedTime: acceptedTime, phase: 'succeeded' })
            : send(404, {})
        }
        if (url.pathname === '/v2/bot/insight/message/delivery')
          return send(200, { status: 'ready', ...deliveries })
        const channel = /^\/v2\/bot\/message\/delivery\/(push|reply|broadcast|multicast)$/.exec(
          url.pathname,
        )?.[1]
        if (channel)
          return send(200, {
            status: 'ready',
            success: deliveries['api' + channel[0].toUpperCase() + channel.slice(1)] ?? 0,
          })
        if (url.pathname === '/v2/bot/message/aggregation/info')
          return send(200, { numOfCustomAggregationUnits: aggregationUnits.size })
        if (url.pathname === '/v2/bot/message/aggregation/list')
          return send(200, { customAggregationUnits: [...aggregationUnits] })
        if (url.pathname === '/v2/bot/insight/message/event/aggregation')
          return send(200, { overview: { uniqueImpression: null }, messages: [], clicks: [] })
        if (url.pathname === '/v2/bot/insight/message/event') {
          const requestId = url.searchParams.get('requestId')
          return requestId && sent.has(requestId)
            ? send(200, { overview: { requestId, delivered: 1 }, messages: [], clicks: [] })
            : send(404, {})
        }
        const menuInsight = /^\/v2\/bot\/insight\/richmenu\/([^/]+)\/(daily|summary)$/.exec(
          url.pathname,
        )
        if (menuInsight)
          return send(200, {
            richMenuId: menuInsight[1],
            metricsFrom: url.searchParams.get('from'),
            metricsTo: url.searchParams.get('to'),
            clicks: [],
          })
        // 只有固定的合成檔可以下載。OCR、逐字稿與候選均由正式提供者產生。
        const fixture =
          /^\/v2\/bot\/message\/media-(image|audio|text|pdf)-[a-z0-9-]+\/content$/.exec(
            url.pathname,
          )?.[1]
        if (fixture) {
          if (url.pathname.includes('media-image-retry-') && !interrupted.has(path)) {
            interrupted.add(path)
            return send(503, {})
          }
          const files: Record<string, [string, string]> = {
            image: ['inspection.png', 'image/png'],
            audio: ['inspection.m4a', 'audio/mp4'],
            text: ['assignment.txt', 'text/plain'],
            pdf: ['notice.pdf', 'application/pdf'],
          }
          const [name, mime] = files[fixture]
          const bytes = await readFile(
            new URL('../../fixtures/conversation-media/' + name, import.meta.url),
          )
          response.writeHead(200, { 'content-type': mime }).end(bytes)
          return
        }
        if (lookups.has(url.pathname)) return send(200, lookups.get(url.pathname))
        const scopedProfile = /^\/v2\/bot\/profile\/(U[0-9a-f]{32})$/.exec(url.pathname)
        const identity = scopedProfile && scopedMockIdentity(scopedProfile[1])
        if (identity) return send(200, { userId: identity.subject, displayName: identity.name })
        if (
          ['/content', '/content/preview'].some(
            (suffix) => path === '/v2/bot/message/' + messageId + suffix,
          )
        ) {
          response.writeHead(200, { 'content-type': 'image/png' }).end(content)
          return
        }
        if (path === '/v2/bot/message/quota') return send(200, { type: 'limited', value: 1000 })
        if (path === '/v2/bot/message/quota/consumption') return send(200, { totalUsage: usage })
        if (path === '/v2/bot/info')
          return send(200, {
            userId,
            basicId: '@fixture',
            displayName: 'Fixture',
            chatMode: 'bot',
            markAsReadMode: 'manual',
          })
      }
      if (
        request.method === 'POST' &&
        [groupId, roomId].some((id) => path.endsWith('/' + id + '/leave'))
      ) {
        const prefix = path.slice(0, -5)
        if (![...lookups.keys()].some((item) => item.startsWith(prefix))) return send(404, {})
        for (const item of lookups.keys()) if (item.startsWith(prefix)) lookups.delete(item)
        return send(200, {})
      }
      if (path === '/v2/bot/channel/webhook/test' && request.method === 'POST') {
        const raw = await text(request)
        const endpoint = raw ? (JSON.parse(raw)?.endpoint ?? webhookEndpoint) : webhookEndpoint
        const success = endpoint === webhookEndpoint
        return send(200, {
          success,
          timestamp: new Date().toISOString(),
          statusCode: success ? 200 : 404,
          reason: success ? 'OK' : 'Could not connect',
          detail: 'Simulator endpoint registration',
        })
      }
      if (request.method === 'POST' && path === '/v2/bot/user/' + userId + '/linkToken')
        return send(200, { linkToken: randomUUID() })
      if (request.method !== 'POST') return send(404, {})
      const body = (await json(request)) as Record<string, unknown>
      if (path === '/v2/bot/chat/loading/start') return send(body.chatId === userId ? 202 : 400, {})
      if (path === '/v2/bot/chat/markAsRead')
        return send(body.markAsReadToken === readToken ? 200 : 400, {})
      if (notifier) {
        let session = { sessionId: randomUUID() as string, remainingCount: 5 }
        if (path === '/message/v3/notifier/token') {
          if (!accessIdentity(body.liffAccessToken)) return send(401, {})
        } else if (path === '/message/v3/notifier/send?target=service') {
          const previous = sessions.get(String(body.notificationToken))
          if (!previous) return send(401, {})
          if (body.templateName !== templateName) return send(403, {})
          if (!body.params || typeof body.params !== 'object' || Array.isArray(body.params))
            return send(400, {})
          sessions.delete(String(body.notificationToken))
          session = { ...previous, remainingCount: previous.remainingCount - 1 }
        } else return send(404, {})
        const notificationToken = session.remainingCount ? randomUUID() : ''
        if (notificationToken) sessions.set(notificationToken, session)
        return send(200, {
          ...session,
          notificationToken,
          expiresIn: notificationToken ? 31536000 : 0,
        })
      }
      const validation = path.includes('/message/validate/')
      const operation =
        /^\/v2\/bot\/message\/(?:validate\/)?(reply|push|multicast|narrowcast|broadcast)$/.exec(
          path,
        )?.[1]
      if (!operation) return send(404, {})
      if (
        !Array.isArray(body.messages) ||
        !body.messages.length ||
        body.messages.length > 5 ||
        body.messages.some(
          (message) =>
            typeof message?.type !== 'string' ||
            !message.type ||
            (message.type === 'text' &&
              (typeof message.text !== 'string' || !message.text || message.text.length > 5000)),
        )
      )
        return send(400, { message: 'Invalid messages' })
      if (validation) return send(200, {})
      if (operation === 'reply') {
        if (typeof body.replyToken !== 'string' || !body.replyToken || replies.has(body.replyToken))
          return send(400, { message: 'Invalid reply token' })
        replies.add(body.replyToken)
        onAcceptedReply?.(body.replyToken, body.messages as Array<unknown>)
        for (const message of body.messages) console.log(JSON.stringify(message))
      }
      if (operation === 'push' && (typeof body.to !== 'string' || !body.to)) return send(400, {})
      if (
        operation === 'multicast' &&
        (!Array.isArray(body.to) ||
          !body.to.length ||
          body.to.length > 500 ||
          body.to.some((id) => typeof id !== 'string' || !/^U[0-9a-f]{32}$/.test(id)))
      )
        return send(400, {})
      const units =
        operation === 'push' || operation === 'multicast' ? body.customAggregationUnits : undefined
      if (
        units !== undefined &&
        (!Array.isArray(units) ||
          units.length > 1 ||
          units.some((unit) => typeof unit !== 'string' || !/^[a-zA-Z0-9_]{1,30}$/.test(unit)))
      )
        return send(400, { message: 'Invalid customAggregationUnits' })
      const key = operation === 'reply' ? undefined : request.headers['x-line-retry-key']
      if (key !== undefined && (typeof key !== 'string' || !validRetryKey(key)))
        return send(400, { message: 'Invalid X-Line-Retry-Key' })
      // Only accepted requests reserve a key. A replay returns the original push receipt.
      const now = Date.now()
      const previous = key && accepted.get(key)
      if (previous && now < previous.expiresAt) {
        response.setHeader('x-line-accepted-request-id', previous.requestId)
        return send(409, {
          message: 'The retry key is already accepted',
          sentMessages: previous.sentMessages,
        })
      }
      const requestId = randomUUID()
      const sentMessages =
        operation === 'push' || operation === 'reply'
          ? body.messages.map(({ type }) => ({
              id: randomUUID(),
              ...(['text', 'textV2', 'sticker', 'image', 'video', 'template', 'flex'].includes(
                type,
              ) && { quoteToken: randomUUID() }),
            }))
          : undefined
      if (key) accepted.set(key, { requestId, expiresAt: now + 86_400_000, sentMessages })
      if (operation === 'push')
        onAcceptedPush?.(String(body.to), body.messages as Array<unknown>, String(key))
      sent.add(requestId)
      if (units?.length) aggregationUnits.add(units[0])
      if (operation === 'narrowcast') narrowcasts.set(requestId, new Date().toISOString())
      response.setHeader('x-line-request-id', requestId)
      const metric = 'api' + operation[0].toUpperCase() + operation.slice(1)
      deliveries[metric] = (deliveries[metric] ?? 0) + 1
      if (operation !== 'reply')
        usage += operation === 'multicast' ? (body.to as Array<string>).length : 1
      send(operation === 'narrowcast' ? 202 : 200, { sentMessages })
    } catch {
      send(400, { message: 'Invalid request' })
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  if (!keepAlive) server.unref()
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('missing simulator address')
  const baseURL = 'http://127.0.0.1:' + address.port
  return {
    baseURL,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const platform = await startPlatform(true)
  console.log('LINE_MOCK_PLATFORM_URL=' + platform.baseURL)
}
