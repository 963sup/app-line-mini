import { createFileRoute } from '@tanstack/react-router'
import { retryRepositoryEvents } from '../../../composition/repository-event-bus.server'

export const Route = createFileRoute('/api/internal/retry-repository-events')({
  server: { handlers: { GET: ({ request }) => retryRepositoryEvents(request) } },
})
