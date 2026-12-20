import { createFileRoute } from '@tanstack/react-router'
import { manageUserProfile } from '../../../../../contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts'

export const Route = createFileRoute('/api/user/profile')({
  server: { handlers: { POST: manageUserProfile } },
})
