import { createFileRoute } from '@tanstack/react-router'
import { updateStatus } from '../../../../../contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts'

export const Route = createFileRoute('/api/account/status')({
  server: { handlers: { PATCH: updateStatus } },
})
