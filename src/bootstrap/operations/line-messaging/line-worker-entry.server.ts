import { runLineWorkers } from '../../../infrastructure/execution/poll.server.ts'
import { openInbox } from '../../../infrastructure/persistence/messaging/line-inbox.server.ts'
import { lineAccountRegistration } from '../line-identity/line-account-registration.server.ts'
import { lineJobProcessor } from './line-worker.server.ts'

await runLineWorkers(import.meta.url, {
  processor: (job) => lineJobProcessor(job, lineAccountRegistration()),
  retryFailed: (destination, eventId) => openInbox().retryFailed(destination, eventId),
})
