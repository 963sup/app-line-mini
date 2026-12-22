import { createFileRoute } from '@tanstack/react-router'
import { updateIssue } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'
import { readIssue } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/read-issue-resource.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/issues/$issue_number')({
  server: {
    handlers: {
      GET: readIssue,
      PATCH: updateIssue,
    },
  },
})
