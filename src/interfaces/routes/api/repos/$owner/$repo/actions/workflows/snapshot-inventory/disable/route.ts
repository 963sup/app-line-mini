import { createFileRoute } from '@tanstack/react-router'
import { disableWorkflow } from '../../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/manage-manual-workflow.http.server.ts'

export const Route = createFileRoute(
  '/api/repos/$owner/$repo/actions/workflows/snapshot-inventory/disable',
)({ server: { handlers: { PUT: disableWorkflow } } })
