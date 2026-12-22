import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../contexts/governance/adapters/inbound/http/iam/identity/line-login.http.server.ts'

export const Route = createFileRoute('/api/firebase-token')({
  server: { handlers: { POST } },
})
