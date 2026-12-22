import { createFileRoute } from '@tanstack/react-router'
import { listSubscribers } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/contribution/community.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/subscribers')({
  server: { handlers: { GET: listSubscribers } },
})
