import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/project/project/list-my-projects.http.server.ts'

export const Route = createFileRoute('/api/project/list-my-projects')({
  server: { handlers: { POST } },
})
