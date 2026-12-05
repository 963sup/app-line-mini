// feature:new registration account.manage-owners
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/account/adapters/in/manage-owners.http.server.ts"
export const Route = createFileRoute("/api/account/manage-owners")({
  server: { handlers: { POST } },
})
