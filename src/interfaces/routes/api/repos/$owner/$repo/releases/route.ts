import { createFileRoute } from '@tanstack/react-router'
import {
  createRelease,
  listReleases,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/releases')({
  server: { handlers: { GET: listReleases, POST: createRelease } },
})
