import { createFileRoute } from '@tanstack/react-router'
import { retryRepositoryEvents } from '../../../../bootstrap/operations/repository-events/retry-repository-events.server'

export const Route = createFileRoute('/api/internal/retry-repository-events')({
  server: { handlers: { GET: ({ request }) => retryRepositoryEvents(request) } },
})
