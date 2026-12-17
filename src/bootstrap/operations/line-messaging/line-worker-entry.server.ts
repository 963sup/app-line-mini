import { runLineWorkers } from '../../../infrastructure/execution/poll.server.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { lineAccountRegistration } from '../line-identity/line-account-registration.server.ts'
import { lineJobProcessor } from './line-worker.server.ts'

await runLineWorkers(import.meta.url, {
  processor: (job) => lineJobProcessor(job, job === 'command' ? lineAccountRegistration() : []),
  retryFailed: (destination, eventId) =>
    openInbox(adminFirestore()).retryFailed(destination, eventId),
})
