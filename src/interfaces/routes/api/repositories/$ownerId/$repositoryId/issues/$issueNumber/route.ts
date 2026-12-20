import { createFileRoute } from '@tanstack/react-router'
import { updateIssue } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'
import { readIssue } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/read-issue-resource.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber',
)({
  server: {
    handlers: {
      GET: readIssue,
      PATCH: updateIssue,
    },
  },
})
