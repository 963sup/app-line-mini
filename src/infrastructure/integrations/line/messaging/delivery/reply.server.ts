import { HTTPFetchError, type messagingApi } from '@line/bot-sdk'
import type { openInbox } from '../inbox/inbox.server.ts'

export function lineReply(client: Pick<messagingApi.MessagingApiClient, 'replyMessage'>) {
  return async (replyToken: string, message: messagingApi.Message) => {
    await client.replyMessage({ replyToken, messages: [message] })
  }
}

export async function processReply(
  inbox: ReturnType<typeof openInbox>,
  reply: (token: string, message: messagingApi.Message) => Promise<void>,
  id?: string,
) {
  const job = await inbox.claim(Date.now(), id)
  if (!job) return false
  try {
    await reply(job.token, job.message)
  } catch (error) {
    if (error instanceof HTTPFetchError && error.status === 400) await inbox.finish(job, 'rejected')
    console.warn(
      'LINE reply failed',
      job.id,
      error instanceof HTTPFetchError
        ? error.status
        : error instanceof Error
          ? error.name
          : typeof error,
    )
    return true
  }
  await inbox.finish(job, 'sent')
  return true
}
