import { createFileRoute } from '@tanstack/react-router'
import { updateIssue } from '../../../../../handlers/repository/issue/manage-issue.http.server.ts'
import { readIssue } from '../../../../../handlers/repository/issue/read-issue-resource.http.server.ts'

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
