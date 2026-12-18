import { createFileRoute } from '@tanstack/react-router'
import { readProperties } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/properties/values')({
  server: { handlers: { GET: readProperties } },
})
