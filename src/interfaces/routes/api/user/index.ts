import { createFileRoute } from '@tanstack/react-router'
import {
  manageUserProfile,
  readCurrentUser,
} from '../../../../contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts'

export const Route = createFileRoute('/api/user/')({
  server: { handlers: { GET: readCurrentUser, PATCH: manageUserProfile } },
})
