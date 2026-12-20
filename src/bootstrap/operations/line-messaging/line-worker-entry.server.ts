import { runLineWorkers } from '../../../infrastructure/execution/poll.server.ts'
import { openInbox } from '../../../infrastructure/persistence/messaging/line-inbox.server.ts'
import { lineJobProcessor } from './line-worker.server.ts'

await runLineWorkers(import.meta.url, {
  processor: lineJobProcessor,
  retryFailed: (destination, eventId) => openInbox().retryFailed(destination, eventId),
})
