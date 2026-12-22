import { runLineWorkers } from '../../../infrastructure/execution/execution-poll.server.ts'
import { openInbox } from '../../dependencies/line-messaging/firestore/line-messaging-queues.server.ts'
import { lineJobProcessor } from './line-messaging-line-worker.server.ts'

await runLineWorkers(import.meta.url, {
  processor: lineJobProcessor,
  retryFailed: (destination, eventId) => openInbox().retryFailed(destination, eventId),
})
