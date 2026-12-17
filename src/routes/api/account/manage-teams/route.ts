import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/account/team/manage-teams.http.server.ts'

export const Route = createFileRoute('/api/account/manage-teams')({
  server: { handlers: { POST } },
})
