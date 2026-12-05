import { HTTPFetchError, messagingApi } from '@line/bot-sdk'
import type { openInbox } from '../inbox/inbox.server.ts'

import type { ChatEntry } from '../events/events.ts'

export async function processCommand(inbox: ReturnType<typeof openInbox>, entries: readonly ChatEntry[]) {
  const job = await inbox.claimCommand()
  if (!job) return false
  let renewal = Promise.resolve()
  const heartbeat = setInterval(() => {
    renewal = renewal.then(() => inbox.renewCommand(job)).catch(error => {
      console.warn('LINE command lease renewal failed', job.id, error instanceof Error ? error.name : typeof error)
    })
  }, 10000)
  const stopHeartbeat = async () => {
    clearInterval(heartbeat)
    await renewal
  }
  try {
    const { operation } = job.command
    if (job.command.kind === 'event') {
      const context = job.command.context
      const entry = entries.find(item => item.operation === operation && item.event === context.type && (!item.messageType || item.messageType === context.detail?.type) &&
        item.conversations.includes(context.conversation) && item.onEvent)
      if (!entry?.onEvent || (entry.requiresSubject && !context.subject)) throw new Error('事件處理已停用')
      const outcome = await entry.onEvent(context)
      await stopHeartbeat()
      if (outcome === 'authentication-required') await inbox.skipUnauthenticated(job)
      else await inbox.completeCommand(job, job.command.reply ?? '')
      return true
    }
    const { context } = job.command
    const entry = entries.find(item => (item.operation ?? item.postback) === operation && item.conversations.includes('user') && item.privatePostback)
    if (!entry?.privatePostback) throw new Error('未註冊的操作')
    const text = await entry.privatePostback(context.subject, context)
    await stopHeartbeat()
    await inbox.completeCommand(job, text)
  } catch (error) {
    await stopHeartbeat()
    await inbox.failCommand(job)
    console.warn('LINE command failed', job.id, job.attempts, error instanceof HTTPFetchError ? error.status : error instanceof Error ? error.name : typeof error)
  } finally { clearInterval(heartbeat) }
  return true
}

export function lineReply(client: Pick<messagingApi.MessagingApiClient, 'replyMessage'>) {
  return async (replyToken: string, message: messagingApi.Message) => {
    await client.replyMessage({ replyToken, messages: [message] })
  }
}

export async function processReply(inbox: ReturnType<typeof openInbox>, reply: (token: string, message: messagingApi.Message) => Promise<void>) {
  const job = await inbox.claim()
  if (!job) return false
  try {
    await reply(job.token, job.message)
  } catch (error) {
    if (error instanceof HTTPFetchError && error.status === 400) await inbox.finish(job, 'rejected')
    console.warn('LINE reply failed', job.id, error instanceof HTTPFetchError ? error.status : error instanceof Error ? error.name : typeof error)
    return true
  }
  await inbox.finish(job, 'sent')
  return true
}
