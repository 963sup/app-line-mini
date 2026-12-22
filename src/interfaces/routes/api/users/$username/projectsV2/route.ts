import { createFileRoute } from '@tanstack/react-router'
import { listUserProjects } from '../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute('/api/users/$username/projectsV2')({
  server: { handlers: { GET: listUserProjects } },
})
