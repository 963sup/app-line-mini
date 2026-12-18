import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/project/project/list-my-projects.http.server.ts'

export const Route = createFileRoute('/api/project/list-my-projects')({
  server: { handlers: { POST } },
})
