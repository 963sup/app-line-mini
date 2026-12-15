import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/repository/access/manage-access.http.server.ts'

export const Route = createFileRoute('/api/repository/manage-access')({
  server: { handlers: { POST } },
})
