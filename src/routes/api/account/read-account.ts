// feature:new registration account.read-account
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/account/adapters/in/read-account.http.server.ts"
export const Route = createFileRoute("/api/account/read-account")({
  server: { handlers: { POST } },
})
