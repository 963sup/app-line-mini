import { createFileRoute } from '@tanstack/react-router'
import { dispatchWorkflow } from '../../../../../../../handlers/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/dispatches',
)({ server: { handlers: { POST: dispatchWorkflow } } })
