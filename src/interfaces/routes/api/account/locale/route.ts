import { createFileRoute } from '@tanstack/react-router'
import { updateLocale } from '../../../../../contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts'

export const Route = createFileRoute('/api/account/locale')({
  server: { handlers: { PATCH: updateLocale } },
})
