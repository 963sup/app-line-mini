import { createFileRoute } from '@tanstack/react-router'
import {
  createDeployment,
  listDeployments,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/deployments')({
  server: { handlers: { GET: listDeployments, POST: createDeployment } },
})
