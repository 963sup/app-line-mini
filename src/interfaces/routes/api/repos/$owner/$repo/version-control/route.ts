import { createFileRoute } from '@tanstack/react-router'
import { writeVersion } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/version-control')({
  server: { handlers: { POST: writeVersion } },
})
