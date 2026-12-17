import { createFileRoute } from '@tanstack/react-router'
import { enableWorkflow } from '../../../../../../../handlers/repository/actions/manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/enable',
)({ server: { handlers: { PUT: enableWorkflow } } })
