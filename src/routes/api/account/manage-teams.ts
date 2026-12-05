// feature:new registration account.manage-teams
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/account/adapters/in/manage-teams.http.server.ts"
export const Route = createFileRoute("/api/account/manage-teams")({
  server: { handlers: { POST } },
})
