import { createFileRoute } from '@tanstack/react-router'
import { readTopics } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/topics')({
  server: { handlers: { GET: readTopics } },
})
