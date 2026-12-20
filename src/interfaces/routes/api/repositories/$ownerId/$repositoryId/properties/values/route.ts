import { createFileRoute } from '@tanstack/react-router'
import { readProperties } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/properties/values')({
  server: { handlers: { GET: readProperties } },
})
