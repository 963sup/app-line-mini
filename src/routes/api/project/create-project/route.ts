import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/project/project/create-project.http.server.ts'

export const Route = createFileRoute('/api/project/create-project')({
  server: { handlers: { POST } },
})
