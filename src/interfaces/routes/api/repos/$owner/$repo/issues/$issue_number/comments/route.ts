import { listIssueComments } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/read-issue-resource.http.server.ts'
import { createFileRoute } from '@tanstack/react-router'
import { commentOnIssue } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/issues/$issue_number/comments')({
  server: {
    handlers: {
      GET: listIssueComments,
      POST: commentOnIssue,
    },
  },
})
