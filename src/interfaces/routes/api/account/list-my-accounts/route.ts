import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/governance/adapters/inbound/http/iam/directory/list-my-accounts.http.server.ts'

export const Route = createFileRoute('/api/account/list-my-accounts')({
  server: { handlers: { POST } },
})
