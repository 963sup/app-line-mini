import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/repository/repository/manage-repository.http.server.ts'

export const Route = createFileRoute('/api/repository/manage')({
  server: { handlers: { POST } },
})
