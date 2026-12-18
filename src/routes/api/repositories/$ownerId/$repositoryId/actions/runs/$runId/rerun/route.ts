import { createFileRoute } from '@tanstack/react-router'
import { rerunWorkflow } from '../../../../../../../handlers/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/rerun',
)({ server: { handlers: { POST: rerunWorkflow } } })
