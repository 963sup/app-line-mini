import { createFileRoute } from '@tanstack/react-router'
import { disableWorkflow } from '../../../../../../../handlers/repository/actions/manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/disable',
)({ server: { handlers: { PUT: disableWorkflow } } })
