import { serverEnv } from '../../../../environments/server.server.ts'
import { deliveryRetryKey } from './delivery/retry-protocol.server.ts'
import { requiredEnv } from '../../../../environments/required-env.server.ts'

export function messagingChannelSecret() {
  return requiredEnv('LINE_CHANNEL_SECRET')
}

export function messagingChannelAccessToken() {
  return requiredEnv('LINE_CHANNEL_ACCESS_TOKEN')
}

export function trialConfiguration(environment: () => { projectId: string; mode: string }) {
  const owner = serverEnv('LINE_DEV_REVIEW_OWNER')
  const reviewer = serverEnv('LINE_DEV_REVIEWER')
  const bot = serverEnv('LINE_DEV_BOT_USER_ID')
  if (
    !owner ||
    !reviewer ||
    !bot ||
    new Set([owner, reviewer, bot]).size !== 3 ||
    ![owner, reviewer, bot].every((id) => /^U[0-9a-f]{32}$/i.test(id))
  )
    return
  if (
    serverEnv('VERCEL') === '1' ||
    serverEnv('NODE_ENV') === 'production' ||
    serverEnv('VERCEL_ENV') === 'production'
  )
    return
  const env = environment()
  if (env.projectId === 'app-line-mini' || (env.mode !== 'emulator' && env.mode !== 'ambient'))
    return
  return { owner, reviewer, bot, key: deliveryRetryKey(['review', bot, owner, reviewer]) }
}
