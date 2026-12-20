import { createFileRoute } from '@tanstack/react-router'
import { createIssue } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'
import { listIssues } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/read-issue-resource.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/issues/')({
  server: {
    handlers: {
      GET: listIssues,
      POST: createIssue,
    },
  },
})
