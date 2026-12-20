import { createFileRoute } from '@tanstack/react-router'
import { readWorkflow } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory',
)({ server: { handlers: { GET: readWorkflow } } })
