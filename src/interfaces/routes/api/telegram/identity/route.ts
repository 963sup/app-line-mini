import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/governance/adapters/inbound/http/iam/identity/telegram-identity.http.server.ts'

export const Route = createFileRoute('/api/telegram/identity')({
  server: { handlers: { POST } },
})
