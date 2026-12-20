import { runLineWorkers } from '../../../infrastructure/execution/execution-poll.server.ts'
import { openInbox } from '../../../infrastructure/persistence/messaging/messaging-line-inbox.server.ts'
import { lineJobProcessor } from './line-messaging-line-worker.server.ts'

await runLineWorkers(import.meta.url, {
  processor: lineJobProcessor,
  retryFailed: (destination, eventId) => openInbox().retryFailed(destination, eventId),
})
