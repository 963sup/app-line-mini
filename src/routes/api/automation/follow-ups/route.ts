import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/repository/issue/follow-up.http.server.ts'

export const Route = createFileRoute('/api/automation/follow-ups')({
  server: { handlers: { POST } },
})
