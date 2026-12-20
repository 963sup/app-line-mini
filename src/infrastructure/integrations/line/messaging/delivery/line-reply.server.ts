import type { GroupReplyScope } from './line-protocol.protocol.ts'
import { HTTPFetchError } from '@line/bot-sdk'
import type { messagingApi } from '@line/bot-sdk'
import type { RuntimeMessagingClient } from '../line-runtime-client.server.ts'

type ReplyLease = {
  group: GroupReplyScope | null
  id: string
  available: number
  token: string
  sendBefore: number
  message: messagingApi.Message
  previouslyAttempted: boolean
}
interface ReplyQueue {
  claim: (clock: () => number, id?: string) => Promise<ReplyLease | null | undefined>
  finish: (
    job: ReplyLease,
    state: 'expired' | 'unconfirmed' | 'rejected' | 'sent',
    clock: () => number,
  ) => Promise<unknown>
}

export function lineReply(client: Pick<RuntimeMessagingClient, 'replyMessage'>) {
  return async (replyToken: string, message: messagingApi.Message) => {
    await client.replyMessage({ replyToken, messages: [message] })
  }
}

export async function processReply(
  inbox: ReplyQueue,
  reply: (token: string, message: messagingApi.Message) => Promise<void>,
  id?: string,
  clock = Date.now,
  permitted?: (group: GroupReplyScope) => Promise<boolean>,
) {
  const job = await inbox.claim(clock, id)
  if (job === undefined) return false
  if (job === null) return true
  if (job.group !== null && clock() < job.sendBefore) {
    if (!permitted || !(await permitted(job.group))) {
      await inbox.finish(job, job.previouslyAttempted ? 'unconfirmed' : 'rejected', clock)
      return true
    }
  }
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

/** Best-effort inline replies must not change acceptance of an already recorded event. */
export function inlineLineReply(connection: () => Pick<RuntimeMessagingClient, 'replyMessage'>) {
  return async function reply(token: string, message: messagingApi.Message, operation: string) {
    try {
      await lineReply(connection())(token, message)
    } catch (error) {
      console.warn(
        'LINE inline reply failed',
        operation,
        error instanceof Error ? error.name : typeof error,
      )
    }
  }
}

export function inlineTextReply(reply: ReturnType<typeof inlineLineReply>) {
  return (token: string, text: string, operation: string) =>
    reply(token, { type: 'text', text }, operation)
}
