import { createFileRoute } from '@tanstack/react-router'
import { manageUserProfile } from '../../../contexts/account/composition/user-profile.server'

export const Route = createFileRoute('/api/user/profile')({
  server: { handlers: { POST: manageUserProfile } },
})
