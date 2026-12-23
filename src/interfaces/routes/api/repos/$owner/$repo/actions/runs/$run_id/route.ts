import { createFileRoute } from '@tanstack/react-router'
import {
  deleteActionRun,
  readActionRun,
} from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/read-action-run.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/actions/runs/$run_id')({
  server: { handlers: { GET: readActionRun, DELETE: deleteActionRun } },
})
