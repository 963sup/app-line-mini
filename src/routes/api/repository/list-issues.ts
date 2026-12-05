// feature:new registration repository.list-issues
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/repository/adapters/in/list-issues.http.server.ts"
export const Route = createFileRoute("/api/repository/list-issues")({
  server: { handlers: { POST } },
})
