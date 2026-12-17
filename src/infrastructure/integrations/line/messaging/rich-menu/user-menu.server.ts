import { serverEnv } from '../../../../../environments/server.server.ts'
import { verifyRuntimeBotDestination } from '../runtime-client.server.ts'
import { defaultMenuAlias, guestMenuAlias } from './grid.ts'
import { lineApiOrigin } from '../../config/api-origin.server.ts'
import { messagingChannelAccessToken } from '../config.server.ts'
import { discardUpstreamBody, upstream } from '../../../../http/request/upstream.server.ts'
import { readBoundedBody } from '../../../../http/request/bounded-body.server.ts'

/** Reconcile only the application's own menus. A missing rollout alias disables writes. */
export async function syncUserMenu(
  userId: string,
  resolve: () => Promise<'registered' | 'unregistered' | 'conflict'>,
  request = menuRequest,
) {
  if (!/^U[0-9a-f]{32}$/i.test(userId)) throw Error('無效的 LINE 使用者')
  const path = '/v2/bot/user/' + userId + '/richmenu'
  const alias = (key: string) => request('/v2/bot/richmenu/alias/' + key)
  for (let attempt = 0; attempt < 2; attempt++) {
    const guest = await alias(guestMenuAlias)
    if (!guest) return 'inactive'
    const current = await request(path)
    const identity = await resolve()
    if (identity === 'conflict') return 'conflict'
    const registered = identity === 'registered'
    const defaultPath = '/v2/bot/user/all/richmenu'
    // A staged alias is not the default. Never unlink a user into an unverified fallback.
    if (!registered && (await request(defaultPath)) !== guest) return 'inactive'
    const target = registered ? await alias(defaultMenuAlias) : undefined
    if (registered && !target) throw Error('尚未確認正式選單')
    if (current !== target) {
      if (current && current !== guest) {
        const name = await request('/v2/bot/richmenu/' + current, 'GET', 'name')
        if (!name || !/^workspace-native-[a-f0-9]{64}$/.test(name)) return 'unmanaged'
      }
      if ((await resolve()) !== identity) continue
      try {
        if (target) await request(path + '/' + target, 'POST')
        else await request(path, 'DELETE')
      } catch (error) {
        // A timeout can follow a committed write. Re-read before replaying anything.
        if (typeof error === 'number' && error >= 400 && error < 500) throw error
        if (attempt === 0) continue
        throw error
      }
    }
    if ((await request(path)) !== target) continue
    if (registered && (await alias(defaultMenuAlias)) !== target) continue
    if (
      !registered &&
      ((await alias(guestMenuAlias)) !== guest || (await request(defaultPath)) !== guest)
    )
      continue
    if ((await resolve()) === identity) return 'confirmed'
  }
  return 'unconfirmed'
}

async function menuRequest(
  path: string,
  method = 'GET',
  field = 'richMenuId',
): Promise<string | undefined> {
  const response = await upstream(
    lineApiOrigin() + path,
    { method, headers: { authorization: 'Bearer ' + messagingChannelAccessToken() } },
    undefined,
    3000,
  ).catch((error: unknown) => {
    if (method === 'GET' && error === 404) return undefined
    throw error
  })
  if (!response) return
  if (method !== 'GET') {
    await discardUpstreamBody(response)
    return
  }
  const bytes = await readBoundedBody(response, 65536)
  if (!bytes) throw Error('選單回應超出限制')
  const value = JSON.parse(bytes.toString('utf8'))?.[field]
  if (
    typeof value !== 'string' ||
    (field === 'richMenuId' && !/^richmenu-[a-f0-9]{32}$/i.test(value))
  )
    throw Error('無效的選單回應')
  return value
}

/** This optional projection never changes a registration result. Activation requires a
 * configured Bot, a verified runtime channel and a staged onboarding alias. */
export async function reconcileAccountMenu(
  userId: string,
  resolve: Parameters<typeof syncUserMenu>[1],
  destination?: string,
) {
  const bot = serverEnv('LINE_ONBOARDING_BOT_ID')
  if (!bot || (destination !== undefined && destination !== bot)) return
  try {
    await verifyRuntimeBotDestination(bot)
    const outcome = await syncUserMenu(userId, resolve)
    if (outcome !== 'confirmed') console.warn('LINE menu reconciliation', outcome)
  } catch (error) {
    console.warn(
      'LINE menu reconciliation unavailable',
      typeof error === 'number' ? error : error instanceof Error ? error.name : typeof error,
    )
  }
}
