import { createFileRoute } from '@tanstack/react-router'
import { deleteProfile } from '../../../../../contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts'

export const Route = createFileRoute('/api/account/deletion')({
  server: { handlers: { DELETE: deleteProfile } },
})
