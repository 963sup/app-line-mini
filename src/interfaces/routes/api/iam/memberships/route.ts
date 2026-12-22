import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/governance/adapters/inbound/http/iam/membership/change-owner-eligibility.http.server.ts'

export const Route = createFileRoute('/api/iam/memberships')({
  server: { handlers: { POST } },
})
