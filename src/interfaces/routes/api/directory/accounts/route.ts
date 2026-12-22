import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../contexts/governance/adapters/inbound/http/iam/directory/list-my-accounts.http.server.ts'

export const Route = createFileRoute('/api/directory/accounts')({
  server: { handlers: { GET } },
})
