import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/project/project/manage-project.http.server.ts'

export const Route = createFileRoute('/api/project/manage')({
  server: { handlers: { POST } },
})
