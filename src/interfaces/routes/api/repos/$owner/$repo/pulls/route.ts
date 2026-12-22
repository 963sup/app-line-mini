import { createFileRoute } from '@tanstack/react-router'
import { listPulls } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/pulls')({
  server: { handlers: { GET: listPulls } },
})
