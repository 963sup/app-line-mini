import { createFileRoute } from '@tanstack/react-router'
import { writeVersion } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/version-control')({
  server: { handlers: { POST: writeVersion } },
})
