import { createFileRoute } from '@tanstack/react-router'
import { retryRepositoryEvents } from '../../../../../bootstrap/operations/repository-events/repository-events-public.server.ts'

export const Route = createFileRoute('/api/internal/retry-repository-events')({
  server: { handlers: { GET: ({ request }) => retryRepositoryEvents(request) } },
})
