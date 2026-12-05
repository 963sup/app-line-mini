// feature:new registration iam.change-owner-eligibility
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/iam/adapters/in/change-owner-eligibility.http.server.ts"
export const Route = createFileRoute("/api/iam/change-owner-eligibility")({
  server: { handlers: { POST } },
})
