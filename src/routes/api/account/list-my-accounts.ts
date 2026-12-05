// feature:new registration account.list-my-accounts
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/account/adapters/in/list-my-accounts.http.server.ts"
export const Route = createFileRoute("/api/account/list-my-accounts")({
  server: { handlers: { POST } },
})
