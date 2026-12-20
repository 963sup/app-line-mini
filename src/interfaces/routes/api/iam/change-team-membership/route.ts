import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/governance/adapters/inbound/http/iam/membership/change-team-membership.http.server.ts'

export const Route = createFileRoute('/api/iam/change-team-membership')({
  server: { handlers: { POST } },
})
