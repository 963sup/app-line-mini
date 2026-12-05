// feature:new registration repository.manage-issue
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/repository/adapters/in/manage-issue.http.server.ts"
export const Route = createFileRoute("/api/repository/manage-issue")({
  server: { handlers: { POST } },
})
