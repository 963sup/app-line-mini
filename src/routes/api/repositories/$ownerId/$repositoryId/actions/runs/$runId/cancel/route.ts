import { createFileRoute } from '@tanstack/react-router'
import { cancelWorkflow } from '../../../../../../../handlers/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/cancel',
)({ server: { handlers: { POST: cancelWorkflow } } })
