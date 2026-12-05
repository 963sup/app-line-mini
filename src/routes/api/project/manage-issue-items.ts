// feature:new registration project.manage-issue-items
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/project/adapters/in/manage-issue-items.http.server.ts"
export const Route = createFileRoute("/api/project/manage-issue-items")({
  server: { handlers: { POST } },
})
