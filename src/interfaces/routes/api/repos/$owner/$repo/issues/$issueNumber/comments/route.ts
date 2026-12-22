import { createFileRoute } from '@tanstack/react-router'
import { commentOnIssue } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/issues/$issueNumber/comments')({
  server: {
    handlers: {
      POST: commentOnIssue,
    },
  },
})
