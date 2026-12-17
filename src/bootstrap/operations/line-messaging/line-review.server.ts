import { reviewTrial } from '../../../contexts/account/contracts/application.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { firebaseServerEnvironment } from '../../../infrastructure/integrations/firebase-admin/environment.server.ts'
import type { adminFirestore } from '../../../infrastructure/index.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import { trialStore } from '../../../infrastructure/persistence/account/firestore/review-trial.server.ts'
import {
  trialEvent,
  trialPush,
  trialStatus,
} from '../../../infrastructure/integrations/line/messaging/messages/review-trial.server.ts'
import { stageScopedPush } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import type { WebhookBatch } from '../../../infrastructure/integrations/line/messaging/webhook/payload.ts'

function configuration() {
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
  const env = firebaseServerEnvironment()
  if (env.projectId === 'app-line-mini' || (env.mode !== 'emulator' && env.mode !== 'ambient'))
    return
  return { owner, reviewer, bot, key: deliveryRetryKey(['review', bot, owner, reviewer]) }
}

/** Signed private events only. Trial identities are scoped to this development channel. */
export async function handleTrial(
  batch: WebhookBatch,
  reply: (token: string, text: string) => Promise<void>,
) {
  const pair = configuration()
  if (!pair || pair.bot !== batch.destination) return
  let verified = false
  for (const event of batch.events) {
    const input = trialEvent(batch.destination, event)
    if (!input || (input.sender !== pair.owner && input.sender !== pair.reviewer)) continue
    if (!verified) {
      await verifyRuntimeBotDestination(batch.destination)
      verified = true
    }
    const { id, sender, intent } = input
    const text = await firestoreUnitOfWork().run(async (scope) => {
      const store = trialStore(scope, pair.key)
      const current = await store.read()
      if (intent.type !== 'read' && (await store.seen(id))) return
      const result = reviewTrial(current, pair, sender, intent)
      if (intent.type !== 'read') store.record(id, result?.next)
      if (!result) return '此操作無效或案件已處理，請輸入「查詢進度」。'
      if (result.next)
        stageScopedPush(
          scope,
          id,
          trialPush(pair, result.next),
          'trial:' + pair.key + ':' + result.next.caseId + ':' + result.status,
        )
      return trialStatus[result.status]
    })
    if (text && typeof event.replyToken === 'string' && event.replyToken)
      await reply(event.replyToken, text)
  }
}

/** Recheck the configured recipients and current case before a delayed push. */
export async function maySendTrial(
  db: ReturnType<typeof adminFirestore>,
  guard: string,
  to: string,
) {
  const pair = configuration()
  const [, key, caseId, status] = guard.split(':')
  if (!pair || pair.key !== key || to !== (status === 'pending' ? pair.reviewer : pair.owner))
    return false
  const current = await firestoreUnitOfWork(db).run((scope) => trialStore(scope, key).read())
  if (!current || current.caseId !== caseId || current.status !== status) return false
  await verifyRuntimeBotDestination(pair.bot)
  return true
}
