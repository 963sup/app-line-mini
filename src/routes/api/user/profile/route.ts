import { createFileRoute } from '@tanstack/react-router'
import { manageUserProfile } from '../../handlers/account/profile/user-profile.http.server.ts'

export const Route = createFileRoute('/api/user/profile')({
  server: { handlers: { POST: manageUserProfile } },
})
