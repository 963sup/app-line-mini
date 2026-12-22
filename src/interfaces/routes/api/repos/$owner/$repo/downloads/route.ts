import { createFileRoute } from '@tanstack/react-router'
import { listDownloads } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/downloads')({
  server: { handlers: { GET: listDownloads } },
})
