import { createFileRoute } from '@tanstack/react-router'
import { manageIssue } from '../../../../../handlers/repository/issue/manage-issue.http.server.ts'
import { readIssueResource } from '../../../../../handlers/repository/issue/read-issue-resource.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber',
)({
  server: {
    handlers: {
      GET: ({ request, params }) => readIssueResource(request, params),
      PATCH: ({ request, params }) => manageIssue(request, params),
    },
  },
})
