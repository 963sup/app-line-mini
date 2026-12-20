import { createFileRoute } from '@tanstack/react-router'
import { commentOnIssue } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber/comments',
)({
  server: {
    handlers: {
      POST: commentOnIssue,
    },
  },
})
