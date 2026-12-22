import { createFileRoute } from '@tanstack/react-router'
import { readWorkflow } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/actions/workflows/$workflow_id')({
  server: { handlers: { GET: readWorkflow } },
})
