import { createFileRoute } from '@tanstack/react-router'
import { manageIssue } from '../../../../../../handlers/repository/issue/manage-issue.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber/comments',
)({
  server: {
    handlers: {
      POST: ({ request, params }) => manageIssue(request, { ...params, comments: true }),
    },
  },
})
