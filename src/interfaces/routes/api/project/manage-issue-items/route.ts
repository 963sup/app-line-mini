import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/project/project-item/manage-issue-items.http.server.ts'

export const Route = createFileRoute('/api/project/manage-issue-items')({
  server: { handlers: { POST } },
})
