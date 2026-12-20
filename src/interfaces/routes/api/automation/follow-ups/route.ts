import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/repository/issue/follow-up.http.server.ts'

export const Route = createFileRoute('/api/automation/follow-ups')({
  server: { handlers: { POST } },
})
