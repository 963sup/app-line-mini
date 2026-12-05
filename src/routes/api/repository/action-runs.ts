import { createFileRoute } from '@tanstack/react-router'
import { readRuns } from '../../../contexts/repository/composition/action-runs.server'

export const Route = createFileRoute('/api/repository/action-runs')({
  server: { handlers: { GET: readRuns } },
})
