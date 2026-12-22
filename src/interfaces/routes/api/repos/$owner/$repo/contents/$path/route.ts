import { PUT as putContent } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/put-content.http.server.ts'
import { DELETE as deleteContent } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/delete-content.http.server.ts'
import { createFileRoute } from '@tanstack/react-router'
import { readContent } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/contents/$path')({
  server: { handlers: { PUT: putContent, DELETE: deleteContent, GET: readContent } },
})
