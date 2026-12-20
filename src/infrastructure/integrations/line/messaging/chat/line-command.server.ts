import { leaseHeartbeat } from '../../../../messaging/command-bus/command-bus-lease-heartbeat.server.ts'
import { HTTPFetchError } from '@line/bot-sdk'
import type { ChatEntry, CommandJob } from '../events/line-events.protocol.ts'

type CommandLease = { id: string; available: number; attempts: number; command: CommandJob }
interface CommandQueue {
  claimCommand: () => Promise<CommandLease | null | undefined>
  renewCommand: (job: CommandLease) => Promise<void>
  skipUnauthenticated: (job: CommandLease) => Promise<unknown>
  completeCommand: (job: CommandLease, text: string) => Promise<unknown>
  failCommand: (job: CommandLease) => Promise<unknown>
}

export async function processCommand(inbox: CommandQueue, entries: ReadonlyArray<ChatEntry>) {
  const job = await inbox.claimCommand()
  if (job === null) return true
  if (!job) return false
  const stopHeartbeat = leaseHeartbeat(
    10_000,
    () => inbox.renewCommand(job),
    () => console.warn('LINE command lease renewal failed', job.id),
  )
  try {
    const { operation } = job.command
    if (job.command.kind === 'event') {
      const context = job.command.context
      const entry = entries.find(
        (item) =>
          item.operation === operation &&
          item.event === context.type &&
          (!item.messageType || item.messageType === context.detail?.type) &&
          item.conversations.includes(context.conversation) &&
          item.onEvent,
      )
      if (!entry?.onEvent || (entry.requiresSubject && !context.subject))
        throw new Error('事件處理已停用')
      const outcome = await entry.onEvent(context)
      await stopHeartbeat()
      if (outcome === 'authentication-required') await inbox.skipUnauthenticated(job)
      else await inbox.completeCommand(job, job.command.reply ?? '')
      return true
    }
    const { context } = job.command
    const entry = entries.find(
      (item) =>
        (item.operation ?? item.postback) === operation &&
        item.conversations.includes('user') &&
        item.privatePostback,
    )
    if (!entry?.privatePostback) throw new Error('未註冊的操作')
    const text = await entry.privatePostback(context.subject, context)
    await stopHeartbeat()
    await inbox.completeCommand(job, text)
  } catch (error) {
    await stopHeartbeat()
    await inbox.failCommand(job)
    console.warn(
      'LINE command failed',
      job.id,
      job.attempts,
      error instanceof HTTPFetchError ? error.status : 'unknown',
    )
  } finally {
    await stopHeartbeat()
  }
  return true
}
