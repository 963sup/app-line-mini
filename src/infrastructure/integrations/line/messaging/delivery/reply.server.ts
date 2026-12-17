import { HTTPFetchError } from '@line/bot-sdk'
import type { messagingApi } from '@line/bot-sdk'
import type { RuntimeMessagingClient } from '../runtime-client.server.ts'
import type { openInbox } from '../inbox/inbox.server.ts'

export function lineReply(client: Pick<RuntimeMessagingClient, 'replyMessage'>) {
  return async (replyToken: string, message: messagingApi.Message) => {
    await client.replyMessage({ replyToken, messages: [message] })
  }
}

export async function processReply(
  inbox: ReturnType<typeof openInbox>,
  reply: (token: string, message: messagingApi.Message) => Promise<void>,
  id?: string,
  clock = Date.now,
) {
  const job = await inbox.claim(clock, id)
  if (job === undefined) return false
  if (job === null) return true
  if (clock() >= job.sendBefore) {
    // If only the token expired, release it now. Expired workers cannot settle another claim.
    await inbox.finish(job, job.previouslyAttempted ? 'unconfirmed' : 'expired', clock)
    return true
  }
  try {
    await reply(job.token, job.message)
  } catch (error) {
    if (error instanceof HTTPFetchError && error.status === 400)
      await inbox.finish(job, job.previouslyAttempted ? 'unconfirmed' : 'rejected', clock)
    console.warn(
      'LINE reply failed',
      job.id,
      error instanceof HTTPFetchError ? error.status : 'unknown',
    )
    return true
  }
  await inbox.finish(job, 'sent', clock)
  return true
}
