import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/project/project/manage-project.http.server.ts'

export const Route = createFileRoute('/api/project/manage')({
  server: { handlers: { POST } },
})
