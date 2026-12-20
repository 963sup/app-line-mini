import { createFileRoute } from '@tanstack/react-router'
import { cancelWorkflow } from '../../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/cancel',
)({ server: { handlers: { POST: cancelWorkflow } } })
