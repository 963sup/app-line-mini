import { createFileRoute } from '@tanstack/react-router'
import { cancelWorkflow } from '../../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/actions/runs/$run_id/cancel')({
  server: { handlers: { POST: cancelWorkflow } },
})
