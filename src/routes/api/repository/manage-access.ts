// feature:new registration repository.manage-access
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/repository/adapters/in/manage-access.http.server.ts"
export const Route = createFileRoute("/api/repository/manage-access")({
  server: { handlers: { POST } },
})
