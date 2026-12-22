import { createFileRoute } from '@tanstack/react-router'
import { rerunWorkflow } from '../../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/actions/runs/$run_id/rerun')({
  server: { handlers: { POST: rerunWorkflow } },
})
