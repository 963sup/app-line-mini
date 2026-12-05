import { botClient } from '../integrations/line/api.server'
import { lineReply } from '../integrations/line/messaging/delivery/reply.server'
import { chatEntries } from './line-events.server'
import { receive } from '../integrations/line/messaging/webhook/receive.server'
import { miniAppUrl, required } from '../integrations/line/config.server'
import { platformInbox } from '../integrations/line/messaging/delivery/enqueue.server'

export async function handleLineWebhook(request: Request) {
  const mock = __LINE_LOCAL_MOCK__ ? await import('../../mocks/config/mock-values') : undefined
  const id = process.env.VITE_LIFF_ID?.trim()
  const base = __LINE_LOCAL_MOCK__ ? new URL(request.url).origin : id ? miniAppUrl(id) : ''
  const entries = chatEntries(base)
  return receive(
    request,
    mock ? mock.mockChannelSecret : required('LINE_CHANNEL_SECRET'),
    entries,
    async (batch) => {
      const queued = batch.jobs.filter((job) => !job.inlineReply)
      if (queued.length) await platformInbox().accept({ ...batch, jobs: queued })
      for (const job of batch.jobs) {
        if (!job.inlineReply) continue
        let message = job.message
        if (job.command && job.command.kind !== 'event') {
          const command = job.command
          const entry = entries.find(
            (candidate) => candidate.inlineReply && candidate.postback === command.operation,
          )
          if (!entry?.privatePostback) throw new Error('缺少即時回覆處理程式')
          const text = await entry.privatePostback(command.context.subject, command.context)
          message = { type: 'text', text }
        }
        if (message && job.token) await lineReply(await botClient())(job.token, message)
      }
    },
  )
}
