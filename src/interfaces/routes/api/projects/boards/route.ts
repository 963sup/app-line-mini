import { GET } from '../../../../../contexts/collaboration/adapters/inbound/http/project/project/list-my-projects.http.server.ts'
import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/project/project/create-project.http.server.ts'

export const Route = createFileRoute('/api/projects/boards')({
  server: { handlers: { GET, POST } },
})
