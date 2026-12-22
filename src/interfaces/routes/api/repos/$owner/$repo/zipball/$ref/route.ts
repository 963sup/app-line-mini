import { createFileRoute } from '@tanstack/react-router'
import { readArchive } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/zipball/$ref')({
  server: { handlers: { GET: readArchive } },
})
