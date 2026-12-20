import type { Batch, ChatEntry } from './line-events.protocol.ts'
import type { LineMessage } from '../delivery/line-protocol.protocol.ts'
/** Durable jobs precede immediate replies. Read acknowledgements use the signed event's token only. */
export async function acceptLineBatch(
  batch: Batch,
  entries: ReadonlyArray<
    Pick<ChatEntry, 'inlineReply' | 'conversations' | 'privatePostback' | 'operation' | 'postback'>
  >,
  ports: {
    enqueue: (batch: Batch) => Promise<unknown>
    acknowledge: (token: string, id: string) => Promise<unknown>
    reply: (token: string, message: LineMessage, id: string) => Promise<void>
  },
) {
  const queued = batch.jobs.filter((job) => !job.inlineReply)
  if (queued.length) await ports.enqueue({ ...batch, jobs: queued })
  for (const job of batch.jobs) {
    if (job.readToken) await ports.acknowledge(job.readToken, job.eventId)
    if (!job.inlineReply) continue
    let message = job.message
    if (job.command && job.command.kind !== 'event') {
      const command = job.command
      const entry = entries.find(
        (candidate) =>
          candidate.inlineReply &&
          candidate.conversations.includes('user') &&
          candidate.privatePostback &&
          (candidate.operation ?? candidate.postback) === command.operation,
      )
      if (!entry?.privatePostback) throw new Error('缺少即時回覆處理程式')
      const text = await entry.privatePostback(command.context.subject, command.context)
      message = { type: 'text', text }
    }
    if (message && job.token) await ports.reply(job.token, message, job.eventId)
  }
}
