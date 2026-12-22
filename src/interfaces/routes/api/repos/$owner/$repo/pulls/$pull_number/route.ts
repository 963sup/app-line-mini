import { createFileRoute } from '@tanstack/react-router'
import {
  readPull,
  updatePull,
} from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/pulls/$pull_number')({
  server: { handlers: { GET: readPull, PATCH: updatePull } },
})
