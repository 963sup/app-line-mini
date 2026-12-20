import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/governance/adapters/inbound/http/iam/directory/read-account.http.server.ts'

export const Route = createFileRoute('/api/account/read-account')({
  server: { handlers: { POST } },
})
