import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/governance/adapters/inbound/http/iam/ownership/manage-owners.http.server.ts'

export const Route = createFileRoute('/api/account/manage-owners')({
  server: { handlers: { POST } },
})
