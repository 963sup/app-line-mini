import { isDeepStrictEqual } from 'node:util'
import { buffer } from 'node:stream/consumers'
import { guestMode } from './guest-mode.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import '../firebase/require-emulators.ts'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  mockChannelId,
  mockChannelSecret,
  workspaceGuest,
  workspaceIdentities,
} from '../config/mock-values.ts'
import { botToken, userId as destination } from '../fixtures/line-api-fixtures.ts'
import { startPlatform } from './simulator/line-api-simulator.ts'
import { adminFirestore } from '../../src/infrastructure/index.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { createRepository } from '../../src/bootstrap/operations/repository/repository/repositories.server.ts'
import { firestoreInvitations } from '../../src/bootstrap/dependencies/iam/firestore/invitations.server.ts'
import * as repositoryAccess from '../../src/bootstrap/operations/repository/invitation-access.server.ts'
import { handleLineWebhook } from '../../src/bootstrap/operations/line-messaging/line-webhook.server.ts'
import { botClient } from '../../src/infrastructure/integrations/line/messaging/client.server.ts'
import {
  defaultMenuAlias,
  guestMenu,
  guestMenuAlias,
  nativeMenus,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'
import { renderRichMenu } from '../../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts'
import { publishNative } from '../../src/infrastructure/integrations/line/messaging/rich-menu/publish-native.server.ts'

const scenario = process.env.VITE_MOCK_WORKSPACE
const subject = workspaceGuest.subject
const db = adminFirestore()
if (
  !guestMode(scenario) ||
  adminApp().options.projectId !== 'demo-app-line-mini' ||
  process.env.NODE_ENV === 'production' ||
  process.env.VERCEL === '1' ||
  process.env.LINE_MOCK_PLATFORM_URL
)
  throw Error('Guest requires an isolated local simulator')
const replies = new Map<string, string>()
const platform = await startPlatform(false, undefined, (token, messages) => {
  const first = messages[0]
  if (first && typeof first === 'object' && 'text' in first) replies.set(token, String(first.text))
})
process.env.LINE_MOCK_PLATFORM_URL = platform.baseURL
process.env.LINE_CHANNEL_SECRET = mockChannelSecret
process.env.LINE_CHANNEL_ACCESS_TOKEN = botToken
process.env.LINE_ONBOARDING_BOT_ID = destination
const client = await botClient()
const url = 'https://miniapp.line.me/example'
const menus = [...nativeMenus(url), guestMenu(url)]
const artifacts = []
for (const menu of menus) artifacts.push({ alias: menu.alias, ...(await renderRichMenu(menu)) })
await publishNative(client, client, artifacts, guestMenuAlias, 'prepare')
await publishNative(client, client, artifacts, guestMenuAlias)
const daily = (await client.getRichMenuAlias(defaultMenuAlias)).richMenuId
const guest = (await client.getRichMenuAlias(guestMenuAlias)).richMenuId
async function prepareTarget() {
  const owner = workspaceIdentities.owner
  const actor = await lineIdentity.registerVerifiedLineIdentity(
    mockChannelId,
    owner.subject,
    owner.name,
  )
  const ownerId = 'organization:deadbeef-0000-4000-8000-000000000099'
  const ref = db.collection('accounts').doc(ownerId)
  if (!(await ref.get()).exists)
    await ref.create({ version: 1, name: '示範組織', members: [actor], directOwners: [actor] })
  const repo = await createRepository(
    { subject: actor },
    { ownerId, name: 'operations', requestId: 'deadbeef-0000-4000-8000-000000000098' },
  )
  if (repo.status !== 'ok') throw Error('repository ' + repo.status)
  return { actor, ownerId, repositoryId: repo.repository.id }
}
const invitations = firestoreInvitations(db, repositoryAccess)
const target = scenario === 'guest' ? undefined : await prepareTarget()
const token = scenario === 'summary' ? randomBytes(32).toString('hex') : undefined
if (target && token) {
  const { actor, ...resource } = target
  const issued = await invitations.command(actor, {
    action: 'create-link',
    target: resource,
    token,
    attempt: randomUUID(),
  })
  if (issued.status !== 'ok') throw Error('link ' + issued.status)
}
// Serve the uploaded image only after checking its published hit areas against the compiler.
const pages = new Map(
  await Promise.all(
    menus.map(async ({ alias, definition }) => {
      const { richMenuId } = await client.getRichMenuAlias(alias)
      const published = await client.getRichMenu(richMenuId)
      const { areas, size } = definition
      if (!isDeepStrictEqual(published.areas, areas) || !isDeepStrictEqual(published.size, size))
        throw Error('Rich Menu publication mismatch')
      const png = await buffer(await client.getRichMenuImage(richMenuId))
      return [
        alias,
        { alias, areas, size, image: 'data:image/png;base64,' + png.toString('base64') },
      ] as const
    }),
  ),
)
async function chat(text: string, from?: string) {
  let postback
  if (from !== undefined) {
    const action = pages
      .get(from)
      ?.areas.find(
        ({ action: candidate }) =>
          candidate.type === 'richmenuswitch' && candidate.richMenuAliasId === text,
      )?.action
    if (
      action?.type !== 'richmenuswitch' ||
      !pages.has(text) ||
      (await client.getRichMenuIdOfUser(subject)).richMenuId !== daily
    )
      throw Error('Unavailable menu switch')
    postback = { data: action.data, params: { newRichMenuAliasId: text, status: 'SUCCESS' } }
  }
  const id = randomUUID()
  const body = JSON.stringify({
    destination,
    events: [
      {
        mode: 'active',
        type: postback ? 'postback' : text ? 'message' : 'follow',
        source: { type: 'user', userId: subject },
        webhookEventId: id,
        timestamp: Date.now(),
        replyToken: id,
        ...(postback ? { postback } : text && { message: { id, type: 'text', text } }),
      },
    ],
  })
  const result = await handleLineWebhook(
    new Request('http://127.0.0.1/api/line/webhook', {
      method: 'POST',
      body,
      headers: {
        'x-line-signature': createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
      },
    }),
  )
  const reply = replies.get(id)
  replies.delete(id)
  if (!result.ok) throw Error('Webhook ' + result.status)
  const linked = await client.getRichMenuIdOfUser(subject).catch((e: unknown) => {
    if (e instanceof Error && 'status' in e && e.status === 404)
      return client.getDefaultRichMenuId()
    throw e
  })
  if (linked.richMenuId !== guest && linked.richMenuId !== daily) throw Error('Unexpected menu')
  const uid = await lineIdentity.uidForRegisteredLineUser(mockChannelId, subject)
  if (uid && target && !token) {
    const { actor, ownerId, repositoryId } = target
    // A fixed attempt lets IAM handle redelivery, including after acceptance.
    const sent = await invitations.command(actor, {
      action: 'send',
      uid,
      attempt: 'deadbeef-0000-4000-8000-000000000097',
      ...(scenario === 'member'
        ? { target: { ownerId } }
        : { target: { ownerId, repositoryId }, role: 'write' as const }),
    })
    if (sent.status !== 'ok') throw Error('invitation ' + sent.status)
  }
  const alias = linked.richMenuId === daily ? defaultMenuAlias : guestMenuAlias
  return {
    reply,
    registered: !!uid,
    menu: alias === defaultMenuAlias ? 'Registered' : 'Guest',
    page: pages.get(postback && alias === defaultMenuAlias ? text : alias),
    base: url,
    link: token && !uid ? url + '/notifications#invite=' + token : undefined,
  }
}
let busy = false
export async function guestChat(req: IncomingMessage, res: ServerResponse) {
  if (
    req.method !== 'POST' ||
    !/^127\.0\.0\.1:\d+$/.test(req.headers.host ?? '') ||
    req.headers.origin !== 'http://' + req.headers.host ||
    req.headers['content-type'] !== 'text/plain' ||
    req.socket.remoteAddress !== '127.0.0.1'
  )
    return res.writeHead(403).end()
  if (busy) return res.writeHead(409).end()
  busy = true
  try {
    req.setEncoding('utf8')
    let text = ''
    for await (const chunk of req) {
      text += chunk
      if (text.length > 512) return res.writeHead(400).end()
    }
    const from = req.headers['x-mock-menu']
    if (Array.isArray(from)) return res.writeHead(400).end()
    const value = await chat(text, from)
    res
      .writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      .end(JSON.stringify(value))
  } catch (error) {
    console.error('Guest simulation failed', error instanceof Error ? error.name : 'unknown')
    res.writeHead(500).end()
  } finally {
    busy = false
  }
}
