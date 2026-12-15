import { createFileRoute } from '@tanstack/react-router'
import { readWorkflow } from '../../../../../../handlers/repository/actions/manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory',
)({ server: { handlers: { GET: readWorkflow } } })
