import { createFileRoute } from '@tanstack/react-router'
import {
  deleteSubscription,
  readSubscription,
  updateSubscription,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/subscription')({
  server: {
    handlers: { GET: readSubscription, PUT: updateSubscription, DELETE: deleteSubscription },
  },
})
