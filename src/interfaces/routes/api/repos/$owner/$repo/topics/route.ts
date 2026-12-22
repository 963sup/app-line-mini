import { createFileRoute } from '@tanstack/react-router'
import {
  readTopics,
  setTopics,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/topics')({
  server: { handlers: { GET: readTopics, PUT: setTopics } },
})
