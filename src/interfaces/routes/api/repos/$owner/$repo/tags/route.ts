import { createFileRoute } from '@tanstack/react-router'
import { listTags } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/tags')({
  server: { handlers: { GET: listTags } },
})
