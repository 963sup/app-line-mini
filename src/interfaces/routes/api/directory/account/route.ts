import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../contexts/governance/adapters/inbound/http/iam/directory/read-account.http.server.ts'

export const Route = createFileRoute('/api/directory/account')({
  server: { handlers: { GET } },
})
