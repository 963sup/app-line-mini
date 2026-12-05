// feature:new registration iam.change-team-membership
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/iam/adapters/in/change-team-membership.http.server.ts"
export const Route = createFileRoute("/api/iam/change-team-membership")({
  server: { handlers: { POST } },
})
